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
  }).populate({
    path: "courses",
    populate: {
      path: "courseSection",
      populate: [{ path: "course" }, { path: "meetingTimes.location" }, { path: "instructors", select: "name SBU_ID" }],
    },
  });

  // Check if semester belongs to planned or completed
  const isPlanned = academicRecord.plannedSchedules.some(
    (id: unknown) => (id as { toString(): string }).toString() === studentSemester?._id.toString(),
  );
  const isCompleted = academicRecord.completedSemesters.some(
    (id: unknown) => (id as { toString(): string }).toString() === studentSemester?._id.toString(),
  );

  // If not found in either, create a new planned semester
  if (!studentSemester) {
    console.log(`[DEBUG] Creating new student semester for semesterId ${semesterId}`);
    studentSemester = new StudentSemesterModel({
      semester: semesterId,
      courses: [],
      termGpa: 0,
      credits: 0,
      attemptedCredits: 0,
      earnedCredits: 0,
    });
    await studentSemester.save();
    console.log(`[DEBUG] Saved new student semester with ID ${studentSemester._id}`);

    // Add to planned schedules
    academicRecord.plannedSchedules.push(studentSemester._id);
    await academicRecord.save();
    console.log(`[DEBUG] Added semester to plannedSchedules`);
  }

  // Since studentSemester is populated, courses will be objects with status property
  // But TypeScript doesn't know this, so we need to cast
  const courses = studentSemester.courses as unknown as Array<{ status: string; [key: string]: unknown }>;

  const enrolled = courses.filter((c) => c.status === EnrollmentStatus.ENROLLED);
  const waitlisted = courses.filter((c) => c.status === EnrollmentStatus.WAITLISTED);
  const dropped = courses.filter(
    (c) => c.status === EnrollmentStatus.DROPPED || c.status === EnrollmentStatus.WITHDREW,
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
 * Enroll a student in a course section
 */
export async function enrollStudent(studentId: string, classNumber: number) {
  // Use transaction to prevent race conditions during enrollment
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const student = await UserModel.findById(studentId).populate("academicRecord").session(session);

    if (!student || student.role !== UserRole.Student) {
      throw new Error("Student not found");
    }

    // Get the course section
    const section = await CourseSectionModel.findOne({ classNumber })
      .populate("course")
      .populate("meetingTimes.location")
      .populate("instructors", "name SBU_ID")
      .session(session);

    if (!section) {
      throw new Error("Course section not found");
    }

    // Type assertion for populated field
    const studentData = student as unknown as { academicRecord: string | { _id: string } };
    const academicRecordId =
      typeof studentData.academicRecord === "string" ? studentData.academicRecord : studentData.academicRecord._id;

    const academicRecord = await AcademicRecordModel.findById(academicRecordId)
      .populate("accountHolds")
      .session(session);
    if (!academicRecord) {
      throw new Error("Academic record not found");
    }

    // CRITICAL: Check for active account holds before allowing registration
    const accountHolds = academicRecord.accountHolds || [];
    const activeHolds = accountHolds.filter((hold) => {
      if (typeof hold === "string" || !hold) return false;
      // Check if hold has been removed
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

    // Find or create student semester for this term - MUST be owned by this student
    const allStudentSemesters = [...academicRecord.plannedSchedules, ...academicRecord.completedSemesters];
    let studentSemester = await StudentSemesterModel.findOne({
      _id: { $in: allStudentSemesters },
      semester: section.semesterId,
    }).session(session);

    if (!studentSemester) {
      studentSemester = new StudentSemesterModel({
        semester: section.semesterId,
        courses: [],
        termGpa: 0,
        credits: 0,
        attemptedCredits: 0,
        earnedCredits: 0,
      });
      await studentSemester.save({ session });

      // Add to planned schedules if not already there
      const semesterIdObj = studentSemester._id;
      const isAlreadyPlanned = academicRecord.plannedSchedules.some((id) => id.toString() === semesterIdObj.toString());
      if (!isAlreadyPlanned) {
        academicRecord.plannedSchedules.push(semesterIdObj as never);
        await academicRecord.save({ session });
      }
    }

    // Check if student is already enrolled/waitlisted in this section
    const existingEntry = await StudentSemesterEntryModel.findOne({
      _id: { $in: studentSemester.courses },
      courseSection: section._id,
      status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.WAITLISTED] },
    }).session(session);

    if (existingEntry) {
      throw new Error("Already enrolled or waitlisted in this section");
    }

    // Get course credits
    const course = section.course as { credits?: number; department?: string; number?: number };
    const credits = course?.credits || 3;

    // Count current enrolled students WITH SESSION for consistency
    const enrolledCount = await StudentSemesterEntryModel.countDocuments({
      courseSection: section._id,
      status: EnrollmentStatus.ENROLLED,
    }).session(session);

    // Determine if should enroll or waitlist
    let enrollmentStatus: EnrollmentStatus;
    let waitlistPosition: number | undefined;

    if (enrolledCount < section.capacity) {
      enrollmentStatus = EnrollmentStatus.ENROLLED;
    } else {
      // Add to waitlist
      const waitlistCount = await StudentSemesterEntryModel.countDocuments({
        courseSection: section._id,
        status: EnrollmentStatus.WAITLISTED,
      }).session(session);

      if (waitlistCount >= section.waitlistCapacity) {
        throw new Error("Waitlist is full");
      }

      enrollmentStatus = EnrollmentStatus.WAITLISTED;
      waitlistPosition = waitlistCount + 1;
    }

    // Create the enrollment entry
    const entry = new StudentSemesterEntryModel({
      courseSection: section._id,
      status: enrollmentStatus,
      attemptedCredits: credits,
      earnedCredits: 0,
      waitlistPosition,
      _classNumber: classNumber,
      _department: course?.department,
      _courseNumber: course?.number,
      _sectionNumber: section.sectionNumber,
    });
    await entry.save({ session });

    // Add to student semester
    studentSemester.courses.push(entry._id);
    await studentSemester.save({ session });

    // Update StudentSemester credits if enrolled (not waitlisted)
    if (enrollmentStatus === EnrollmentStatus.ENROLLED) {
      studentSemester.credits = (studentSemester.credits || 0) + credits;
      studentSemester.attemptedCredits = (studentSemester.attemptedCredits || 0) + credits;
      await studentSemester.save({ session });
    }

    // Update course section status
    await updateCourseSectionStatus(section._id.toString(), session);

    // Commit the transaction
    await session.commitTransaction();

    return {
      entry,
      status: enrollmentStatus,
      waitlistPosition,
    };
  } catch (error) {
    // Rollback on any error
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

/**
 * Drop a student from a course section
 */
export async function dropStudent(studentId: string, classNumber: number) {
  // Use transaction to ensure atomicity when processing waitlist
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const student = await UserModel.findById(studentId).populate("academicRecord").session(session);

    if (!student || student.role !== UserRole.Student) {
      throw new Error("Student not found");
    }

    // Get the course section
    const section = await CourseSectionModel.findOne({ classNumber }).session(session);

    if (!section) {
      throw new Error("Course section not found");
    }

    // Type assertion for populated field
    const studentData = student as unknown as { academicRecord: string | { _id: string } };
    const academicRecordId =
      typeof studentData.academicRecord === "string" ? studentData.academicRecord : studentData.academicRecord._id;

    const academicRecord = await AcademicRecordModel.findById(academicRecordId).session(session);
    if (!academicRecord) {
      throw new Error("Academic record not found");
    }

    // Find student semester for this term - MUST be owned by this student
    const allStudentSemesters = [...academicRecord.plannedSchedules, ...academicRecord.completedSemesters];
    const studentSemester = await StudentSemesterModel.findOne({
      _id: { $in: allStudentSemesters },
      semester: section.semesterId,
    }).session(session);

    if (!studentSemester) {
      throw new Error("Not enrolled in this semester");
    }

    // Find the enrollment entry
    const entry = await StudentSemesterEntryModel.findOne({
      _id: { $in: studentSemester.courses },
      courseSection: section._id,
      status: { $in: [EnrollmentStatus.ENROLLED, EnrollmentStatus.WAITLISTED] },
    }).session(session);

    if (!entry) {
      throw new Error("Not enrolled or waitlisted in this section");
    }

    const wasEnrolled = entry.status === EnrollmentStatus.ENROLLED;
    const course = section.course as { credits?: number };
    const credits = course?.credits || 3;

    // Update status to dropped
    entry.status = EnrollmentStatus.DROPPED;
    entry.waitlistPosition = undefined;
    await entry.save({ session });

    // Update StudentSemester credits if was enrolled
    if (wasEnrolled) {
      studentSemester.credits = Math.max(0, (studentSemester.credits || 0) - credits);
      studentSemester.attemptedCredits = Math.max(0, (studentSemester.attemptedCredits || 0) - credits);
      await studentSemester.save({ session });
    }

    // If student was enrolled, process waitlist
    if (wasEnrolled) {
      await processWaitlist(section._id.toString(), session);
    } else {
      // If student was waitlisted, update positions for remaining waitlisted students
      await updateWaitlistPositions(section._id.toString(), session);
    }

    // Update course section status
    await updateCourseSectionStatus(section._id.toString(), session);

    await session.commitTransaction();

    return { entry };
  } catch (error) {
    await session.abortTransaction();
    throw error;
  } finally {
    session.endSession();
  }
}

/**
 * Process waitlist when a spot opens up (move first waitlisted student to enrolled)
 */
async function processWaitlist(sectionId: string, session?: mongoose.ClientSession) {
  // Find the first waitlisted student
  const query = StudentSemesterEntryModel.findOne({
    courseSection: sectionId,
    status: EnrollmentStatus.WAITLISTED,
    waitlistPosition: 1,
  });
  const firstWaitlisted = session ? await query.session(session) : await query;

  if (firstWaitlisted) {
    // Move to enrolled
    firstWaitlisted.status = EnrollmentStatus.ENROLLED;
    firstWaitlisted.waitlistPosition = undefined;
    await firstWaitlisted.save({ session });

    // Update positions for remaining waitlisted students
    await updateWaitlistPositions(sectionId, session);
  }
}

/**
 * Update waitlist positions after a change
 */
async function updateWaitlistPositions(sectionId: string, session?: mongoose.ClientSession) {
  const query = StudentSemesterEntryModel.find({
    courseSection: sectionId,
    status: EnrollmentStatus.WAITLISTED,
  }).sort({ waitlistPosition: 1 });
  const waitlistedEntries = session ? await query.session(session) : await query;

  // Use bulkWrite for better performance
  if (waitlistedEntries.length > 0) {
    const bulkOps = waitlistedEntries.map((entry, index) => ({
      updateOne: {
        filter: { _id: entry._id },
        update: { $set: { waitlistPosition: index + 1 } },
      },
    }));

    await StudentSemesterEntryModel.bulkWrite(bulkOps, { session });
  }
}

/**
 * Update course section status based on enrollment
 */
async function updateCourseSectionStatus(sectionId: string, session?: mongoose.ClientSession) {
  const query = CourseSectionModel.findById(sectionId);
  const section = session ? await query.session(session) : await query;
  if (!section) return;

  const enrolledCountQuery = StudentSemesterEntryModel.countDocuments({
    courseSection: sectionId,
    status: EnrollmentStatus.ENROLLED,
  });
  const enrolledCount = session ? await enrolledCountQuery.session(session) : await enrolledCountQuery;

  if (enrolledCount >= section.capacity) {
    const waitlistCountQuery = StudentSemesterEntryModel.countDocuments({
      courseSection: sectionId,
      status: EnrollmentStatus.WAITLISTED,
    });
    const waitlistCount = session ? await waitlistCountQuery.session(session) : await waitlistCountQuery;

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
  // For now, return a simple window - can be enhanced later with class standing logic
  const semester = await SemesterModel.findOne({ semesterId });

  if (!semester) {
    throw new Error("Semester not found");
  }

  // Simple: registration is open from advancedRegistrationBegins to lateRegistration
  return {
    start: semester.advancedRegistrationBegins,
    end: semester.lateRegistration,
  };
}
