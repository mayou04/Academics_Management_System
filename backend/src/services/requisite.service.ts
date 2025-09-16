import { getCourse } from "@/repositories/course.repository";
import { getGradeBySymbol } from "@/repositories/grade.repository";

import { AcademicRecord, Student, StudentSemester, StudentSemesterEntry } from "@/types/models.types";
import { Requisite, ValidationResult } from "@/types/requisite.types";
import { ComparisonOps, EnrollmentStatus, ProgramType } from "@/types/enums";

/**
 * Validates a student's planned semester schedule against all course requisites.
 * It assumes the repository layer returns plain objects, not Mongoose documents.
 */
export async function validateStudentSchedule(
  student: Student,
  schedule: StudentSemester
): Promise<ValidationResult> {
  const errors: string[] = [];
  const successfulCourses: string[] = [];
  const warnings: string[] = [];
  const academicRecord = student.academicRecord;

  if (academicRecord.accountHolds.length > 0) {
    errors.push("Account Hold prevents registration.");
    return { isValid: false, errors, warnings, successfulCourses };
  }

  for (const semesterEntry of schedule.courseEntries) {
    // The repository returns a plain Course object, so we access its properties directly
    const course = await getCourse(semesterEntry.courseSection.course.id);
    if (!course) {
      errors.push(`Course ${semesterEntry.courseSection.course.id} not found in catalog.`);
      continue;
    }

    const isMet = await evaluate(course.requisite, academicRecord, schedule, "PREREQUISITE");

    if (isMet) {
      successfulCourses.push(course.id);
    } else {
      errors.push(`Requisite not met for ${course.id}.`);
    }
  }

  return { isValid: errors.length === 0, errors, warnings, successfulCourses };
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
  constraints: { minGrade?: string } = {}
): Promise<boolean> {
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
      if (context === "COREQUISITE")
        return isTakingCourse(requisite.courseId, schedule.courseEntries);
      return false;

    case "ATTRIBUTE":
      switch (requisite.attribute) {
        case "GPA": return compare(record.cumulativeGpa, requisite.comparison, requisite.value as number);
        case "CREDITS": return compare(record.cumulativeCredits, requisite.comparison, requisite.value as number);
        case "STANDING": return record.standing === requisite.value;
        case "MAJOR":
          return record.programs.some(p => p.type === ProgramType.Major && p.name === requisite.value);
      }
      return false;

    case "MINIMUM_OF":
      const results = await Promise.all(requisite.children.map(child => evaluate(child, record, schedule, context, constraints)));
      const metCount = results.filter(res => res === true).length;
      return metCount >= requisite.count;

    default:
      return false;
  }
}

// =============================================================================
// ## Helper Functions ##
// =============================================================================

/** Flattens the nested semester structure into a single list of completed course entries. */
function getCompletedCourses(record: AcademicRecord): StudentSemesterEntry[] {
  return record.completedSemesters.flatMap((semester) => semester.courseEntries);
}

/** Checks if a student has passed a specific course with an optional minimum grade. */
async function hasPassedCourse(
  courseId: string,
  minGrade: string | undefined,
  completedCourses: StudentSemesterEntry[]
): Promise<boolean> {
  const entry = completedCourses.find(
    (c) => c.courseSection.course.id === courseId && c.status === EnrollmentStatus.COMPLETED);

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
function isTakingCourse(
  courseId: string,
  plannedCourses: StudentSemesterEntry[]
): boolean {
  return plannedCourses.some((c) => c.courseSection.course.id === courseId);
}

/** Performs a numeric comparison based on an operator string. */
function compare(value1: number, op: ComparisonOps, value2: number): boolean {
  if (op === ComparisonOps.gte) return value1 >= value2;
  if (op === ComparisonOps.lte) return value1 <= value2;
  if (op === ComparisonOps.eq) return value1 === value2;
  return false;
}