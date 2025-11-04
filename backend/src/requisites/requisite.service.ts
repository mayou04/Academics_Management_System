import { getGradeBySymbol } from "@/grades/grade.repository";

import type { AcademicRecord, Student, StudentSemester, StudentSemesterEntry, Requisite } from "@app-types";
import { StudentSemesterEntryZodSchema } from "@app-types";
import { ComparisonOps, EnrollmentStatus, ProgramType } from "@app-types/enums";
import type { CourseSection, Course, ValidationResult } from "@app-types";
import { CourseSectionZodSchema, CourseZodSchema } from "@app-types";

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
 * @returns A promise resolving to an object of errors and successes.
 */
export async function validateScheduleAgainstRecord(
  schedule: StudentSemester,
  record: AcademicRecord,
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

    // The core 'evaluate' call
    const isMet = await evaluate(course.requisite, record, schedule, "PREREQUISITE");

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

  // 2. Call the core engine with the student's real academic record
  const { errors, successfulCourses } = await validateScheduleAgainstRecord(schedule, academicRecord);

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
 */
export async function evaluate(
  requisite: Requisite,
  record: AcademicRecord,
  schedule: StudentSemester,
  context: "PREREQUISITE" | "COREQUISITE",
  constraints: { minGrade?: string } = {},
): Promise<boolean> {
  if (!requisite) return true;

  switch (requisite.type) {
    case "AND":
      for (const child of requisite.children) {
        if (!(await evaluate(child, record, schedule, context, constraints))) {
          return false;
        }
      }
      return true;

    case "OR":
      for (const child of requisite.children) {
        if (await evaluate(child, record, schedule, context, constraints)) {
          return true;
        }
      }
      return false;

    case "NOT":
      return !(await evaluate(requisite.child, record, schedule, context, constraints));

    case "CONTEXT":
      return await evaluate(requisite.child, record, schedule, requisite.context, constraints);

    case "CONSTRAINT":
      return await evaluate(requisite.child, record, schedule, context, { minGrade: requisite.minGrade });

    case "COURSE":
      if (context === "PREREQUISITE")
        return await hasPassedCourse(requisite.courseId, constraints.minGrade, getCompletedCourses(record));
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
          return compare(record.cumulativeCredits, requisite.comparison, requisite.value as number);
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
        requisite.children.map((child) => evaluate(child, record, schedule, context, constraints)),
      );
      const metCount = results.filter((res) => res === true).length;
      return metCount >= requisite.count;

    case "QUERY":
      // Find courses matching the query criteria
      const matchingCourses = await findMatchingCourses(requisite, getCompletedCourses(record));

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
  console.log(completedCourses);
  const entry = completedCourses.find((c) => {
    if (!hasPopulatedCourse(c)) return false;
    // console.log("Checking completed course:", c.courseSection.course.courseCode, "against", courseId);
    return c.courseSection.course.courseCode === courseId && c.status === EnrollmentStatus.COMPLETED;
  });
  // If no entry, no grade, or grade is not passing, requirement is not met.
  if (!entry?.gradeSymbol) return false;
  const grade = await getGradeBySymbol(entry.gradeSymbol);
  if (!grade?.isPassing) return false;

  // If a minimum grade is required, check it.
  if (minGrade) {
    const requiredGrade = await getGradeBySymbol(minGrade);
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
