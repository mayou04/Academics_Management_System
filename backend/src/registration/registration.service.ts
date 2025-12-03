import {
  AcademicRecordModel,
  StudentSemesterModel,
  StudentSemesterEntryModel,
  CourseSectionModel,
  UserModel,
  SemesterModel,
} from "@/db/models";
import { EnrollmentStatus, CourseStatus } from "@shared/course";
import { UserRole } from "@shared/user";
import mongoose from "mongoose";
import { isGPNCAllowed } from "../../data/no-gpnc-courses";
import dateService from "@/date/date.service";
import { findEnrollmentDate, withinEnrollmentWindow } from "@/semester/semester.service";
import { Student } from "@app-types";

/**
 * Get student's registration summary for a semester
 */
export async function getStudentRegistrationSummary(studentId: string, semesterId: number) {
  const student = await UserModel.findById(studentId).populate<{ academicRecord: unknown }>("academicRecord");

  if (!student || student.role !== UserRole.Student) {
    throw new Error("Student not found");
  }

  const academicRecord = await AcademicRecordModel.findById(student.academicRecord).populate("accountHolds");
  if (!academicRecord) {
    throw new Error("Academic record not found");
  }

  // Find the student semester for this term from the student's academic record
  // Must search in plannedSchedules and completedSemesters to ensure we get THIS student's semester
  const allStudentSemesters = [...academicRecord.plannedSchedules, ...academicRecord.completedSemesters];

  let studentSemester = await StudentSemesterModel.findOne({
    _id: { $in: allStudentSemesters },
    semester: semesterId,
  })
    .populate({
      path: "courses",
      populate: {
        path: "courseSection",
        populate: [
          { path: "course" },
          { path: "meetingTimes.location" },
          { path: "instructors", select: "name SBU_ID" },
        ],
      },
    })
    .lean();

  console.log(
    `[DEBUG] Found studentSemester with ${studentSemester?.courses?.length || 0} courses for semesterId ${semesterId}`,
  );

  // Check if semester belongs to planned or completed
  let isPlanned = false;
  let isCompleted = false;
  if (studentSemester) {
    const semesterIdStr = String(studentSemester._id);
    isPlanned = academicRecord.plannedSchedules.some(
      (id: unknown) => (id as { toString(): string }).toString() === semesterIdStr,
    );
    isCompleted = academicRecord.completedSemesters.some(
      (id: unknown) => (id as { toString(): string }).toString() === semesterIdStr,
    );
  }

  // If not found in either, create a new planned semester
  if (!studentSemester) {
    console.log(`[DEBUG] Creating new student semester for semesterId ${semesterId}`);
    const newSemester = new StudentSemesterModel({
      semester: semesterId,
      courses: [],
      termGpa: 0,
      credits: 0,
      attemptedCredits: 0,
      earnedCredits: 0,
    });
    await newSemester.save();
    console.log(`[DEBUG] Saved new student semester with ID ${newSemester._id}`);

    // Add to planned schedules
    academicRecord.plannedSchedules.push(newSemester._id);
    await academicRecord.save();
    console.log(`[DEBUG] Added semester to plannedSchedules`);

    // Convert to plain object for consistency
    studentSemester = newSemester.toObject();
  }

  // Since studentSemester is populated, courses will be objects with status property
  // But TypeScript doesn't know this, so we need to cast
  const courses = studentSemester.courses as unknown as Array<{
    status: string;
    courseSection?: { _id: unknown; [key: string]: unknown };
    [key: string]: unknown;
  }>;

  // Get enrollment counts for all sections in one query (only if we have courses)
  let enrollmentMap = new Map<string, number>();
  if (courses.length > 0) {
    const sectionIds = courses.filter((c) => c.courseSection).map((c) => c.courseSection!._id);

    console.log(`[DEBUG] Getting enrollment counts for ${sectionIds.length} sections`);

    if (sectionIds.length > 0) {
      const enrollmentCounts = await StudentSemesterEntryModel.aggregate([
        {
          $match: {
            courseSection: { $in: sectionIds },
            status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.COMPLETED] },
          },
        },
        {
          $group: {
            _id: "$courseSection",
            count: { $sum: 1 },
          },
        },
      ]);

      console.log(`[DEBUG] Enrollment counts result:`, JSON.stringify(enrollmentCounts, null, 2));

      // Create a map for quick lookup
      enrollmentMap = new Map(enrollmentCounts.map((ec) => [String(ec._id), ec.count]));
      console.log(`[DEBUG] Enrollment map size: ${enrollmentMap.size}`);
    }
  }

  // Add enrolled count to each courseSection
  // Note: Imported/historical records may not have courseSection populated
  // We only filter out entries that HAVE a courseSection but it's missing course data
  const coursesWithEnrollment = courses
    .filter((c) => {
      // If courseSection exists but course isn't populated, filter it out
      if (c.courseSection) {
        const section = c.courseSection as { course?: unknown };
        if (!section.course) {
          console.log(`[DEBUG] Filtering out entry with courseSection but without populated course`);
          return false;
        }
      }
      // If courseSection is null/undefined (imported records), keep it - will be handled by frontend
      return true;
    })
    .map((c) => {
      // Only add enrollment count if courseSection exists
      if (!c.courseSection) {
        return c;
      }

      const courseSection = c.courseSection!;
      return {
        ...c,
        courseSection: {
          ...courseSection,
          enrolled: enrollmentMap.get(String(courseSection._id)) || 0,
        },
      };
    });

  const enrolled = coursesWithEnrollment.filter((c) => c.status === EnrollmentStatus.ENROLLED);
  const waitlisted = coursesWithEnrollment.filter((c) => c.status === EnrollmentStatus.WAITLISTED);
  const dropped = coursesWithEnrollment.filter(
    (c) => c.status === EnrollmentStatus.DROPPED || c.status === EnrollmentStatus.WITHDREW,
  );

  console.log(
    `[DEBUG] Summary - Enrolled: ${enrolled.length}, Waitlisted: ${waitlisted.length}, Dropped: ${dropped.length}`,
  );
  console.log(
    `[DEBUG] All course statuses:`,
    coursesWithEnrollment.map((c) => c.status),
  );

  return {
    enrolled,
    waitlisted,
    dropped,
    semester: studentSemester,
    isPlanned,
    isCompleted,
  };
}

/**
 * Enroll a student in a course section using approval pipeline workflow
 *
 * Creates an entry and runs the registration pipeline which handles:
 * - Capacity check (fail fast)
 * - Prerequisites validation
 * - Time conflict detection
 * - Atomic enrollment to prevent race conditions
 *
 * The pipeline can be re-run when advisors approve overrides.
 */
export async function enrollStudent(studentId: string, classNumber: number) {
  const student = await UserModel.findById(studentId).populate("academicRecord");

  if (!student || student.role !== UserRole.Student) {
    throw new Error("Student not found");
  }

  // Get the course section
  const section = await CourseSectionModel.findOne({ classNumber });

  if (!section) {
    throw new Error("Course section not found");
  }

  // Check if late registration deadline has passed
  const semester = await SemesterModel.findOne({ semesterId: section.semesterId });
  if (!semester) {
    throw new Error("Semester not found");
  }

  if (!withinEnrollmentWindow(section.semesterId, studentId)) {
    throw new Error(
      "The late registration deadline has passed. You can no longer enroll in courses for this semester.",
    );
  }

  // Type assertion for populated field
  const studentData = student as unknown as { academicRecord: string | { _id: string } };
  const academicRecordId =
    typeof studentData.academicRecord === "string" ? studentData.academicRecord : studentData.academicRecord._id;

  const academicRecord = await AcademicRecordModel.findById(academicRecordId).populate("accountHolds");
  if (!academicRecord) {
    throw new Error("Academic record not found");
  }

  // Pre-check: Active account holds
  const accountHolds = academicRecord.accountHolds || [];
  const activeHolds = accountHolds.filter((hold) => {
    if (typeof hold === "string" || !hold) return false;
    const holdObj = hold as { removedAt?: Date; type?: string };
    return !holdObj.removedAt || new Date(holdObj.removedAt) > new Date();
  });

  if (activeHolds.length > 0) {
    const holdTypes = activeHolds
      .map((h) => {
        if (typeof h === "string" || !h) return "unknown";
        return (h as { type?: string }).type || "unknown";
      })
      .join(", ");
    throw new Error(`Cannot register: Active holds (${holdTypes}). Please contact your advisor or the registrar.`);
  }

  // Find or create student semester
  const allStudentSemesters = [...academicRecord.plannedSchedules, ...academicRecord.completedSemesters];
  let studentSemester = await StudentSemesterModel.findOne({
    _id: { $in: allStudentSemesters },
    semester: section.semesterId,
  });

  if (!studentSemester) {
    studentSemester = new StudentSemesterModel({
      semester: section.semesterId,
      courses: [],
      termGpa: 0,
      credits: 0,
      attemptedCredits: 0,
      earnedCredits: 0,
    });
    await studentSemester.save();

    academicRecord.plannedSchedules.push(studentSemester._id as never);
    await academicRecord.save();
  }

  // Check if already enrolled/waitlisted
  const existingEntry = await StudentSemesterEntryModel.findOne({
    _id: { $in: studentSemester.courses },
    courseSection: section._id,
    status: {
      $in: [
        EnrollmentStatus.ENROLLED,
        EnrollmentStatus.WAITLISTED,
        EnrollmentStatus.PENDING_PREREQS,
        EnrollmentStatus.PENDING_TIME_CONFLICT,
      ],
    },
  });

  if (existingEntry) {
    // Generate specific error message based on status
    // TP: Claude Sonnet 4.5 - Prompt: Generate better eror message
    const status = existingEntry.status;
    let message = "You are already registered for this class";

    if (status === EnrollmentStatus.ENROLLED) {
      message = "You are already enrolled in this class";
    } else if (status === EnrollmentStatus.WAITLISTED) {
      message = "You are already on the waitlist for this class";
    } else if (status === EnrollmentStatus.PENDING_PREREQS) {
      message = "Your enrollment is pending prerequisite approval for this class";
    } else if (status === EnrollmentStatus.PENDING_TIME_CONFLICT) {
      message = "Your enrollment is pending time conflict resolution for this class";
    }

    throw new Error(message);
  }

  // Check for dropped entry - reuse it instead of creating a new one
  const droppedEntry = await StudentSemesterEntryModel.findOne({
    _id: { $in: studentSemester.courses },
    courseSection: section._id,
    status: { $in: [EnrollmentStatus.DROPPED, EnrollmentStatus.WITHDREW] },
  });

  // Get course credits
  const course = await CourseSectionModel.findById(section._id).populate("course");
  const courseData = course?.course as { credits?: number; department?: string; number?: number };
  const credits = courseData?.credits || 3;

  let entry;
  if (droppedEntry) {
    // Reuse the dropped entry
    entry = droppedEntry;
    entry.status = EnrollmentStatus.PENDING_PREREQS;
    entry.attemptedCredits = credits;
    entry.earnedCredits = 0;
    entry.detectedErrors = [];
    entry.waitlistPosition = undefined;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (entry as any).pipelineHistory.push({
      status: EnrollmentStatus.PENDING_PREREQS,
      timestamp: new Date(),
      reason: "Re-enrolling after drop, awaiting pipeline",
    });
    await entry.save();
  } else {
    // Create new entry with PENDING_PREREQS status (will be updated by pipeline)
    entry = new StudentSemesterEntryModel({
      courseSection: section._id,
      status: EnrollmentStatus.PENDING_PREREQS,
      attemptedCredits: credits,
      earnedCredits: 0,
      _classNumber: classNumber,
      _department: courseData?.department,
      _courseNumber: courseData?.number,
      _sectionNumber: section.sectionNumber,
      overrides: {
        prerequisites: { isWaived: false },
        timeConflict: { isWaived: false },
        deptPermission: { isGranted: false },
      },
      pipelineHistory: [
        {
          status: EnrollmentStatus.PENDING_PREREQS,
          timestamp: new Date(),
          reason: "Entry created, awaiting pipeline",
        },
      ],
    });
    await entry.save();

    // Add to student semester (only if new entry)
    studentSemester.courses.push(entry._id);
    await studentSemester.save();
  }

  // Run the registration pipeline
  const pipelineResult = await runRegistrationPipeline(entry._id.toString(), studentId);

  // Update credits if successfully enrolled
  if (pipelineResult.status === EnrollmentStatus.ENROLLED) {
    studentSemester.credits = (studentSemester.credits || 0) + credits;
    studentSemester.attemptedCredits = (studentSemester.attemptedCredits || 0) + credits;
    await studentSemester.save();
  }

  return {
    entry: await StudentSemesterEntryModel.findById(entry._id),
    ...pipelineResult,
  };
}

/**
 * Drop a student from a course section
 * Uses atomic operations to update roster and trigger waitlist promotion
 */
export async function dropStudent(studentId: string, classNumber: number) {
  const student = await UserModel.findById(studentId).populate("academicRecord");

  if (!student || student.role !== UserRole.Student) {
    throw new Error("Student not found");
  }

  // Get the course section
  const section = await CourseSectionModel.findOne({ classNumber });

  if (!section) {
    throw new Error("Course section not found");
  }

  // Type assertion for populated field
  const studentData = student as unknown as { academicRecord: string | { _id: string } };
  const academicRecordId =
    typeof studentData.academicRecord === "string" ? studentData.academicRecord : studentData.academicRecord._id;

  const academicRecord = await AcademicRecordModel.findById(academicRecordId);
  if (!academicRecord) {
    throw new Error("Academic record not found");
  }

  // Find student semester for this term
  const allStudentSemesters = [...academicRecord.plannedSchedules, ...academicRecord.completedSemesters];
  const studentSemester = await StudentSemesterModel.findOne({
    _id: { $in: allStudentSemesters },
    semester: section.semesterId,
  });

  if (!studentSemester) {
    throw new Error("Not enrolled in this semester");
  }

  // Find the enrollment entry
  const entry = await StudentSemesterEntryModel.findOne({
    _id: { $in: studentSemester.courses },
    courseSection: section._id,
    status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.WAITLISTED] },
  });

  if (!entry) {
    throw new Error("Not enrolled or waitlisted in this section");
  }

  // Get semester to check deadlines
  const semester = await SemesterModel.findOne({ semesterId: section.semesterId });
  if (!semester) {
    throw new Error("Semester not found");
  }

  // Check if dropping/withdrawing is still allowed
  const currentDate = dateService.now();
  if (currentDate > semester.courseWithdrawalEnd) {
    throw new Error("The withdrawal deadline has passed. You can no longer drop or withdraw from this course.");
  }

  const wasEnrolled = entry.status === EnrollmentStatus.ENROLLED;
  const previousStatus = entry.status;

  // Determine if this is a drop or withdrawal based on deadline
  // After lateRegistration (after the last second of that day), it becomes a withdrawal
  const isWithdrawal = currentDate > semester.lateRegistration;
  const newStatus = isWithdrawal ? EnrollmentStatus.WITHDREW : EnrollmentStatus.DROPPED;

  // Update entry status
  entry.status = newStatus;
  entry.waitlistPosition = undefined;

  // If withdrawal, automatically assign grade "W"
  if (isWithdrawal) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    entry.gradeSymbol = "W" as any;
  }

  // Add to pipeline history
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (entry as any).pipelineHistory.push({
    status: newStatus,
    timestamp: new Date(),
    reason: isWithdrawal ? `Withdrew from ${previousStatus}` : `Dropped from ${previousStatus}`,
  });

  await entry.save();

  // Remove student from section's waitlist array if they were waitlisted
  if (previousStatus === EnrollmentStatus.WAITLISTED) {
    section.waitlist = section.waitlist.filter((id) => id.toString() !== studentId.toString());
    await section.save();

    // Update waitlist positions for all remaining students
    const remainingWaitlisted = await StudentSemesterEntryModel.find({
      courseSection: section._id,
      status: EnrollmentStatus.WAITLISTED,
    }).sort({ waitlistPosition: 1 });

    for (let i = 0; i < remainingWaitlisted.length; i++) {
      remainingWaitlisted[i].waitlistPosition = i + 1;
      await remainingWaitlisted[i].save();
    }
  }

  // Update StudentSemester credits if was enrolled
  if (wasEnrolled) {
    const course = await CourseSectionModel.findById(section._id).populate("course");
    const courseData = course?.course as { credits?: number };
    const credits = courseData?.credits || 3;

    studentSemester.credits = Math.max(0, (studentSemester.credits || 0) - credits);
    studentSemester.attemptedCredits = Math.max(0, (studentSemester.attemptedCredits || 0) - credits);
    await studentSemester.save();

    // Trigger waitlist promotion
    await processWaitlistPromotion(section._id.toString());
  }

  // Update course section status
  await updateCourseSectionStatus(section._id.toString());

  return { entry };
}

// processWaitlist removed - using processWaitlistPromotion instead

/**
 * Update course section status based on enrollment
 */
async function updateCourseSectionStatus(sectionId: string, session?: mongoose.ClientSession) {
  const query = CourseSectionModel.findById(sectionId);
  const section = session ? await query.session(session) : await query;
  if (!section) return;

  const enrolledCountQuery = StudentSemesterEntryModel.countDocuments({
    courseSection: sectionId,
    status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.COMPLETED] },
  });
  const enrolledCount = session ? await enrolledCountQuery.session(session) : await enrolledCountQuery;

  // Use section.waitlist array length for efficient waitlist count
  const waitlistCount = section.waitlist.length;

  if (enrolledCount >= section.capacity) {
    if (waitlistCount >= section.waitlistCapacity) {
      section.courseStatus = CourseStatus.CLOSED;
    } else {
      section.courseStatus = CourseStatus.WAITLIST;
    }
  } else {
    section.courseStatus = CourseStatus.OPEN;
  }

  await section.save({ session });
}

/**
 * Get registration window for a student
 */
export async function getRegistrationWindow(studentId: string, semesterId: number) {
  const student = (await UserModel.findById(studentId).populate("academicRecord")) as unknown as Student;
  const enrollmentInfo = await findEnrollmentDate(semesterId, student);

  if (!enrollmentInfo) {
    throw new Error("Enrollment information not found for the student in this semester");
  }

  return {
    start: enrollmentInfo.startDate,
    end: enrollmentInfo.lateRegistrationDate,
  };
}

/**
 * Run the registration pipeline on an entry
 *
 * Focus: Only handles holds, capacity, and waitlist
 * Prerequisites and time conflicts are handled by teammates (features 6.3 and 6.4)
 *
 * @param entryId - The StudentSemesterEntry to process
 * @returns Object with status and any error messages
 */
async function runRegistrationPipeline(entryId: string, studentId: string) {
  const entry = await StudentSemesterEntryModel.findById(entryId).populate("courseSection");
  if (!entry) {
    throw new Error("Entry not found");
  }

  const section = await CourseSectionModel.findById(entry.courseSection);
  if (!section) {
    throw new Error("Course section not found");
  }

  // Get semester to check deadlines
  const semester = await SemesterModel.findOne({ semesterId: section.semesterId });
  if (!semester) {
    throw new Error("Semester not found");
  }

  // Step 0: Capacity Check (Fail Fast if full and no waitlist space)
  const enrolledCount = await StudentSemesterEntryModel.countDocuments({
    courseSection: section._id,
    status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.COMPLETED] },
  });

  if (enrolledCount >= section.capacity) {
    // Class is full - check waitlist capacity and deadline
    const currentDate = dateService.now();

    // Check if waitlist deadline has passed
    if (currentDate > semester.waitlistDate) {
      entry.status = EnrollmentStatus.REJECTED;
      entry.detectedErrors = ["Class is full and waitlist deadline has passed"];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (entry as any).pipelineHistory.push({
        status: EnrollmentStatus.REJECTED,
        timestamp: new Date(),
        reason: "Class is full and waitlist deadline has passed",
      });
      await entry.save();
      await updateCourseSectionStatus(section._id.toString());
      return { status: EnrollmentStatus.REJECTED, errors: ["Class is full and waitlist deadline has passed"] };
    }

    const waitlistCount = section.waitlist.length;

    if (waitlistCount >= section.waitlistCapacity) {
      // Waitlist is also full - reject
      entry.status = EnrollmentStatus.REJECTED;
      entry.detectedErrors = ["Class and waitlist are full"];
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (entry as any).pipelineHistory.push({
        status: EnrollmentStatus.REJECTED,
        timestamp: new Date(),
        reason: "Class and waitlist are full",
      });
      await entry.save();
      await updateCourseSectionStatus(section._id.toString());
      return { status: EnrollmentStatus.REJECTED, errors: ["Class and waitlist are full"] };
    }

    // Add to waitlist
    const nextWaitlistPosition = waitlistCount + 1;
    entry.status = EnrollmentStatus.WAITLISTED;
    entry.waitlistPosition = nextWaitlistPosition;
    entry.detectedErrors = ["Class is full - added to waitlist"];
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (entry as any).pipelineHistory.push({
      status: EnrollmentStatus.WAITLISTED,
      timestamp: new Date(),
      reason: `Added to waitlist at position ${nextWaitlistPosition}`,
    });
    await entry.save();

    // Add student to section's waitlist array (position = array length)
    const studentObjectId = new mongoose.Types.ObjectId(studentId);
    if (!section.waitlist.includes(studentObjectId)) {
      section.waitlist.push(studentObjectId);
      await section.save();
    }

    await updateCourseSectionStatus(section._id.toString());
    return {
      status: EnrollmentStatus.WAITLISTED,
      errors: ["Class is full - added to waitlist"],
      waitlistPosition: nextWaitlistPosition,
    };
  }

  // Step 1: Prerequisites Check
  // Entry point for teammate (feature 6.3)
  // For now, assume prerequisites pass or are waived
  // TODO: Call teammate's prerequisite validation function here

  // Step 2: Time Conflicts Check
  // Entry point for teammate (feature 6.4)
  // For now, assume no time conflicts or they are waived
  // TODO: Call teammate's time conflict detection function here

  // Step 3: Enrollment - Set status to ENROLLED
  entry.status = EnrollmentStatus.ENROLLED;
  entry.detectedErrors = [];
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (entry as any).pipelineHistory.push({
    status: EnrollmentStatus.ENROLLED,
    timestamp: new Date(),
    reason: "Successfully enrolled",
  });
  await entry.save();

  // Update course status
  await updateCourseSectionStatus(section._id.toString());

  return { status: EnrollmentStatus.ENROLLED, errors: [] };
}

/**
 * Process waitlist promotion when a spot opens up
 *
 * @param sectionId - The CourseSection that has an open spot
 */
async function processWaitlistPromotion(sectionId: string) {
  const section = await CourseSectionModel.findById(sectionId);
  if (!section) return;

  // Get semester to check waitlist process deadline
  const semester = await SemesterModel.findOne({ semesterId: section.semesterId });
  if (!semester) return;

  // Check if waitlist process deadline has passed
  const currentDate = dateService.now();
  if (currentDate > semester.waitlistProcessEnd) {
    return; // Cannot promote from waitlist after deadline
  }

  // Check current enrollment count
  const enrolledCount = await StudentSemesterEntryModel.countDocuments({
    courseSection: sectionId,
    status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.COMPLETED] },
  });

  // Check if there's space available
  if (enrolledCount >= section.capacity) {
    return; // No space available
  }

  // Find first waitlisted student (lowest position)
  const firstWaitlisted = await StudentSemesterEntryModel.findOne({
    courseSection: sectionId,
    status: EnrollmentStatus.WAITLISTED,
  }).sort({ waitlistPosition: 1 });

  if (!firstWaitlisted) {
    return; // No one on waitlist
  }

  // Promote to enrolled
  firstWaitlisted.status = EnrollmentStatus.ENROLLED;
  firstWaitlisted.waitlistPosition = undefined;

  // Add to pipeline history
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  (firstWaitlisted as any).pipelineHistory.push({
    status: EnrollmentStatus.ENROLLED,
    timestamp: new Date(),
    reason: "Promoted from waitlist",
  });

  await firstWaitlisted.save();

  // Remove first student from waitlist array (they've been promoted)
  section.waitlist.shift(); // Remove first element
  await section.save();

  // Update waitlist positions for remaining students
  const remainingWaitlisted = await StudentSemesterEntryModel.find({
    courseSection: sectionId,
    status: EnrollmentStatus.WAITLISTED,
  }).sort({ waitlistPosition: 1 });

  for (let i = 0; i < remainingWaitlisted.length; i++) {
    remainingWaitlisted[i].waitlistPosition = i + 1;
    await remainingWaitlisted[i].save();
  }

  // Update course section status
  await updateCourseSectionStatus(sectionId);
}

/**
 * Elect or remove GPNC option for a course
 */
export async function selectGPNC(studentId: string, entryId: string, thresholdGrade: string | null) {
  // 1. Find the StudentSemesterEntry and populate necessary fields
  const entry = await StudentSemesterEntryModel.findById(entryId).populate({
    path: "courseSection",
    populate: { path: "course" },
  });

  if (!entry) {
    throw new Error("Course entry not found");
  }

  // 2. Verify entry belongs to the requesting student
  const studentSemester = await StudentSemesterModel.findOne({
    courses: entryId,
  });

  if (!studentSemester) {
    throw new Error("Student semester not found");
  }

  // Find which academic record contains this student semester
  const academicRecord = await AcademicRecordModel.findOne({
    $or: [{ plannedSchedules: studentSemester._id }, { completedSemesters: studentSemester._id }],
  });

  if (!academicRecord) {
    throw new Error("Academic record not found");
  }

  // Note: Authorization is handled by the router layer
  // The router ensures the correct studentId is passed in (either the user's own ID or the student's ID when a registrar is acting)

  // 3. Check if course is enrolled (not dropped, not waitlisted)
  if (entry.status !== EnrollmentStatus.ENROLLED) {
    throw new Error("You can only elect GPNC for enrolled courses");
  }

  // If removing GPNC, just clear it and return
  if (thresholdGrade === null) {
    entry.GPNC = undefined;
    await entry.save();
    return { success: true, message: "GPNC election removed", entry };
  }

  // 4. Check if course allows GPNC
  const courseSection = entry.courseSection as unknown as {
    course: { department: string; number: number };
    semesterId: number;
  };
  const course = courseSection.course;

  if (!isGPNCAllowed(course.department, course.number)) {
    throw new Error("This course does not support the GPNC option");
  }

  // 5. Check deadline (GPNCSelectionEnd)
  const semester = await SemesterModel.findOne({
    semesterId: courseSection.semesterId,
  });

  if (!semester) {
    throw new Error("Semester not found");
  }

  // Check deadline using system date (respects manual date mode for testing)
  const currentDate = dateService.now();
  if (currentDate > semester.GPNCSelectionEnd) {
    throw new Error("GPNC selection deadline has passed (9th week)");
  }

  // 6. Check if student already selected GPNC for another course this term
  const allEntriesThisTerm = await StudentSemesterEntryModel.find({
    _id: { $in: studentSemester.courses },
    GPNC: { $exists: true, $ne: null },
  });

  // If there's an existing GPNC and it's not this entry, reject
  const existingGPNC = allEntriesThisTerm.find((e) => String(e._id) !== String(entryId));
  if (existingGPNC) {
    throw new Error("You may only select GPNC for one course per term");
  }

  // 7. Validate threshold grade
  const validGrades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D"];
  if (!validGrades.includes(thresholdGrade)) {
    throw new Error("Invalid threshold grade");
  }

  // 8. Update entry
  entry.GPNC = thresholdGrade as "A" | "A-" | "B+" | "B" | "B-" | "C+" | "C" | "C-" | "D+" | "D";
  await entry.save();

  return { success: true, message: "GPNC option selected successfully", entry };
}
