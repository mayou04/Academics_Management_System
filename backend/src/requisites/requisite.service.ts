import { CourseModel } from "@/db/models";
import {
  type AcademicRecord,
  type Student,
  type StudentSemester,
  type StudentSemesterEntry,
  type Requisite,
  type Waiver,
  type CourseSection,
  type Course,
  StudentSemesterEntryZodSchema,
  CourseSectionZodSchema,
  CourseZodSchema,
} from "@app-types";
import { WaiverType } from "@/requisites/requisite.types";
import { ComparisonOps } from "@shared/_legacy";
import { getGradeBySymbol, isGradeSymbol } from "@shared/grades";
import { CourseSectionType, InstructionMode, CourseStatus, EnrollmentStatus } from "@shared/course";
import { ProgramType } from "@shared/academic";
import { ValidationResult } from "./requisite.types";

// Type guard using Zod to check if StudentSemesterEntry has populated course data
function hasPopulatedCourse(
  entry: StudentSemesterEntry,
): entry is StudentSemesterEntry & { courseSection: CourseSection & { course: Course } } {
  const result = StudentSemesterEntryZodSchema.safeParse(entry);
  if (!result.success) return false;

  const validated = result.data;
  if (!validated.courseSection || typeof validated.courseSection === "string") return false;

  const courseSectionResult = CourseSectionZodSchema.safeParse(validated.courseSection);
  if (!courseSectionResult.success) return false;

  const courseSection = courseSectionResult.data;
  if (!courseSection.course || typeof courseSection.course === "string") return false;

  const courseResult = CourseZodSchema.safeParse(courseSection.course);
  return courseResult.success;
}

/**
 * CORE VALIDATION ENGINE: Checks a semester's schedule against a given academic record.
 * This function is the reusable heart of all validation logic.
 * @param schedule The single semester to validate.
 * @param record The academic record (real or projected) to validate against.
 * @param waivers Optional array of waivers to include as virtual completed courses
 * @returns A promise resolving to an object of errors and successes.
 */
export async function validateScheduleAgainstRecord(
  schedule: StudentSemester,
  record: AcademicRecord,
  waivers?: Waiver[],
): Promise<{ errors: string[]; successfulCourses: string[] }> {
  const errors: string[] = [];
  const successfulCourses: string[] = [];

  const scheduleCourses = schedule.courses || [];
  for (const semesterEntry of scheduleCourses) {
    if (typeof semesterEntry === "string") continue;
    if (!hasPopulatedCourse(semesterEntry)) continue;

    const course = semesterEntry.courseSection.course;

    if (!course.requisite) {
      // No requisite means course is always allowed
      successfulCourses.push(course.courseCode);
      continue;
    }

    // The core 'evaluate' call - include waivers if provided
    const isMet = await evaluate(course.requisite, record, schedule, "PREREQUISITE", {}, waivers);

    if (isMet) {
      successfulCourses.push(course.courseCode);
    } else {
      errors.push(`Requisite not met for ${course.courseCode}.`);
    }
  }
  return { errors, successfulCourses };
}

/**
 * Validates a student's eligibility to register for a single, upcoming semester.
 *
 * This checks prerequisites/corequisites for courses in the schedule.
 * Waivers (from academic record) are included to allow registrars to waive specific
 * course requirements as if the student completed them with a passing grade.
 */
export async function validateStudentSchedule(student: Student, schedule: StudentSemester): Promise<ValidationResult> {
  // 1. Perform checks specific to immediate registration
  const academicRecord = student.academicRecord;
  if (!academicRecord || typeof academicRecord === "string") {
    return {
      isValid: false,
      errors: ["Academic record not found."],
      warnings: [],
      successfulCourses: [],
    };
  }

  const accountHolds = academicRecord.accountHolds || [];
  if (accountHolds.length > 0) {
    return {
      isValid: false,
      errors: ["Account Hold prevents registration."],
      warnings: [],
      successfulCourses: [],
    };
  }

  // Get student's degree requirement waivers (granted by registrar)
  // These are treated as if the student completed the course with a passing grade
  // NOTE: Admission requirement waivers are handled differently - they are implicit
  // when an advisor approves a program declaration despite unsatisfied requirements
  const waivers = (academicRecord.degreeRequirementWaivers || []).filter((w): w is Waiver => typeof w !== "string");

  // 2. Call the core engine with the student's real academic record and waivers
  const { errors, successfulCourses } = await validateScheduleAgainstRecord(schedule, academicRecord, waivers);

  // 3. Format the result and return
  return {
    isValid: errors.length === 0,
    errors,
    warnings: [], // Warnings can be implemented here later
    successfulCourses,
  };
}

/**
 * Recursively evaluates a Requisite AST against a student's record and a
 * given semester schedule for checking co-requisites.
 * @param waivers Optional array of waivers to include as virtual completed courses
 */
export async function evaluate(
  requisite: Requisite,
  record: AcademicRecord,
  schedule: StudentSemester,
  context: "PREREQUISITE" | "COREQUISITE",
  constraints: { minGrade?: string } = {},
  waivers?: Waiver[],
): Promise<boolean> {
  if (!requisite) return true;

  // Get completed courses (with waivers if provided)
  const completedCourses = waivers
    ? await getCompletedCoursesWithWaivers(record, waivers)
    : getCompletedCourses(record);

  switch (requisite.type) {
    case "AND":
      for (const child of requisite.children) {
        if (!(await evaluate(child, record, schedule, context, constraints, waivers))) {
          return false;
        }
      }
      return true;

    case "OR":
      for (const child of requisite.children) {
        if (await evaluate(child, record, schedule, context, constraints, waivers)) {
          return true;
        }
      }
      return false;

    case "NOT":
      return !(await evaluate(requisite.child, record, schedule, context, constraints, waivers));

    case "CONTEXT":
      return await evaluate(requisite.child, record, schedule, requisite.context, constraints, waivers);

    case "CONSTRAINT":
      return await evaluate(requisite.child, record, schedule, context, { minGrade: requisite.minGrade }, waivers);

    case "COURSE":
      if (context === "PREREQUISITE")
        return await hasPassedCourse(requisite.courseId, constraints.minGrade, completedCourses);
      if (context === "COREQUISITE") {
        const scheduleCourses = (schedule.courses || []).filter(
          (c): c is StudentSemesterEntry => typeof c !== "string",
        );
        return isTakingCourse(requisite.courseId, scheduleCourses);
      }
      return false;

    case "ATTRIBUTE":
      switch (requisite.attribute) {
        case "GPA":
          return compare(record.cumulativeGpa, requisite.comparison, requisite.value as number);
        case "CREDITS":
          return compare(record.cumulativeEarnedCredits, requisite.comparison, requisite.value as number);
        case "STANDING":
          return record.standing === requisite.value;
        case "MAJOR":
          return (record.programs || []).some((p) => {
            if (typeof p === "string") return false;
            return p.type === ProgramType.Major && p.name === requisite.value;
          });
      }
      return false;

    case "MINIMUM_OF":
      const results = await Promise.all(
        requisite.children.map((child) => evaluate(child, record, schedule, context, constraints, waivers)),
      );
      const metCount = results.filter((res) => res === true).length;
      return metCount >= requisite.count;

    case "QUERY":
      // Find courses matching the query criteria
      const matchingCourses = await findMatchingCourses(requisite, completedCourses);

      let valid = true;
      // Check if we have the minimum count (if specified)
      if (requisite.minCount) {
        valid = matchingCourses.length >= requisite.minCount;
        if (!valid) return false;
      }

      // Check if we have the minimum credits (if specified)
      if (requisite.minCredits) {
        const totalCredits = matchingCourses.reduce((sum, courseEntry) => {
          if (!hasPopulatedCourse(courseEntry)) return sum;
          return sum + (courseEntry.courseSection.course.credits || 0);
        }, 0);
        valid = totalCredits >= requisite.minCredits;
        if (!valid) return false;
      }

      // If neither minCount nor minCredits specified, just check if any courses match
      return matchingCourses.length > 0;

    default:
      return false;
  }
}

// =============================================================================
// ## Helper Functions ##
// =============================================================================

/**
 * Creates a virtual StudentSemesterEntry from a waiver.
 * Waivers are treated as if the student completed the course with a passing grade.
 * This allows waivers to satisfy course prerequisites and QUERY requisites.
 */
async function createVirtualCourseEntryFromWaiver(waiver: Waiver): Promise<StudentSemesterEntry | null> {
  // Check for courseId directly on the waiver (new format from waiver router)
  let courseCode: string | undefined;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  if ((waiver as any).courseId) {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    courseCode = (waiver as any).courseId;
  } else if (waiver.target && typeof waiver.target !== "string") {
    // Legacy format: target object with courseCode
    const target = waiver.target as { courseCode?: string };
    courseCode = target.courseCode;
  }

  if (!courseCode) return null;

  // Fetch the actual course from database to get full details
  const courseDoc = await CourseModel.findOne({ courseCode }).lean();
  if (!courseDoc) return null;

  // Create a properly structured Course object that matches the Zod schema
  const course: Course = {
    _id: courseDoc._id?.toString() || `waiver-course-${waiver._id}`,
    courseCode: courseDoc.courseCode,
    department: courseDoc.department,
    number: courseDoc.number,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    credits: (waiver as any).credits || courseDoc.credits, // Use waiver credits if specified
    name: courseDoc.name,
    description: courseDoc.description,
    sbcs: courseDoc.sbcs || [],
    requisite: courseDoc.requisite as Requisite | undefined,
  };

  // Create a properly structured CourseSection
  const courseSection: CourseSection = {
    _id: `waiver-section-${waiver._id}`,
    course,
    semester: 0, // Virtual semester
    sectionNumber: 0,
    classNbr: 0,
    type: CourseSectionType.LEC,
    instructionMode: InstructionMode.IN_PERSON,
    courseStatus: CourseStatus.OPEN,
    meetingTimes: [],
    capacity: 0,
    waitlistCapacity: 0,
  };

  // Create a virtual semester entry representing this waived course
  // Use the grade from waiver if specified, otherwise use "P" (passing)
  const gradeSymbol = (waiver as any).grade || "P";

  const virtualEntry: StudentSemesterEntry = {
    _id: `waiver-${waiver._id}`,
    courseSection,
    status: EnrollmentStatus.COMPLETED,
    gradeSymbol,
  };

  return virtualEntry;
}

/**
 * Converts an array of waivers into virtual StudentSemesterEntry objects.
 * Only includes course-related waivers (PREREQUISITE, DEGREEREQUIREMENT, ADMISSION types).
 */
async function getWaivedCourses(waivers: Waiver[]): Promise<StudentSemesterEntry[]> {
  const relevantWaiverTypes = [WaiverType.PREREQUISITE, WaiverType.DEGREEREQUIREMENT, WaiverType.ADMISSION];

  const virtualEntries: StudentSemesterEntry[] = [];

  for (const waiver of waivers) {
    if (!relevantWaiverTypes.includes(waiver.type)) continue;

    const entry = await createVirtualCourseEntryFromWaiver(waiver);
    if (entry) {
      virtualEntries.push(entry);
    }
  }

  return virtualEntries;
}

/** Flattens the nested semester structure into a single list of completed course entries. */
function getCompletedCourses(record: AcademicRecord): StudentSemesterEntry[] {
  if (!record.completedSemesters) return [];

  return record.completedSemesters.flatMap((semester) => {
    if (typeof semester === "string") return [];
    const courses = semester.courses || [];
    return courses.filter((c): c is StudentSemesterEntry => typeof c !== "string");
  });
}

/**
 * Gets completed courses including virtual entries from waivers.
 * Waivers are treated as if the student completed the course with a passing grade.
 */
async function getCompletedCoursesWithWaivers(
  record: AcademicRecord,
  waivers?: Waiver[],
): Promise<StudentSemesterEntry[]> {
  const completedCourses = getCompletedCourses(record);

  if (!waivers || waivers.length === 0) {
    return completedCourses;
  }

  const waivedCourses = await getWaivedCourses(waivers);
  return [...completedCourses, ...waivedCourses];
}

/**
 * Find courses matching a QUERY requisite's filters
 */
async function findMatchingCourses(
  requisite: Requisite,
  completedCourses: StudentSemesterEntry[],
): Promise<StudentSemesterEntry[]> {
  if (requisite.type !== "QUERY") return [];

  const matchingCourses = completedCourses.filter((courseEntry) => {
    if (!hasPopulatedCourse(courseEntry)) return false;
    const course = courseEntry.courseSection.course as Course;

    // Check subject filter (department in Course schema)
    if (requisite.department && course.department !== requisite.department) {
      return false;
    }

    // Check level filter (e.g., 200-level, 300-level)
    const minNumber = requisite.minNumber;
    const maxNumber = requisite.maxNumber;

    if (minNumber && course.number < minNumber) {
      return false;
    }

    if (maxNumber && course.number > maxNumber) {
      return false;
    }

    // Check attributes filter (Note: Course schema doesn't have attributes field - may need sbcs instead)
    if (requisite.sbc) {
      if (!course.sbcs || !course.sbcs.includes(requisite.sbc)) {
        return false;
      }
    }

    if (requisite.exclusions && requisite.exclusions.includes(course.courseCode)) {
      return false;
    }

    return true;
  });

  return matchingCourses;
}

/** Checks if a student has passed a specific course with an optional minimum grade. */
async function hasPassedCourse(
  courseId: string,
  minGrade: string | undefined,
  completedCourses: StudentSemesterEntry[],
): Promise<boolean> {
  const entry = completedCourses.find((c) => {
    if (!hasPopulatedCourse(c)) return false;
    return c.courseSection.course.courseCode === courseId && c.status === EnrollmentStatus.COMPLETED;
  });
  // If no entry, no grade, or grade is not passing, requirement is not met.
  if (!entry?.gradeSymbol) return false;
  const grade = isGradeSymbol(entry.gradeSymbol) ? getGradeBySymbol(entry.gradeSymbol) : undefined;
  if (!grade?.isPassing) return false;

  // If a minimum grade is required, check it.
  if (minGrade) {
    const requiredGrade = isGradeSymbol(minGrade) ? getGradeBySymbol(minGrade) : undefined;
    if (!requiredGrade) return false; // Invalid minGrade constraint
    return grade.gpaValue >= requiredGrade.gpaValue;
  }

  return true; // Passed and no minimum grade required
}

/** Checks if a student is planning to take a course in the current semester's schedule. */
function isTakingCourse(courseId: string, plannedCourses: StudentSemesterEntry[]): boolean {
  return plannedCourses.some((c) => {
    if (!hasPopulatedCourse(c)) return false;
    return c.courseSection.course.courseCode === courseId;
  });
}

/** Performs a numeric comparison based on an operator string. */
function compare(value1: number, op: ComparisonOps, value2: number): boolean {
  if (op === ComparisonOps.gte) return value1 >= value2;
  if (op === ComparisonOps.lte) return value1 <= value2;
  if (op === ComparisonOps.eq) return value1 === value2;
  return false;
}
