import {
  AcademicRecord,
  Student,
  StudentSemester,
  StudentSemesterEntry,
} from "../models/models.types";
import {
  Requisite,
} from "../models/requisite.types";
import { getCourse } from "../repository/course.repository";

export interface ValidationResult {
  /** A boolean indicating if the entire schedule is valid for registration. */
  isValid: boolean;
  /** A list of critical errors that prevent registration. */
  errors: string[];
  /** A list of non-critical warnings (e.g., exceeding credit limit). */
  warnings: string[];
  /** A list of courses in the schedule that passed all checks. */
  successfulCourses: string[];
}

/**
 * The main entry point for validating a student's planned semester schedule.
 */
export async function validateStudentSchedule(
  student: Student,
  schedule: StudentSemester
): Promise<ValidationResult> {
  const errors: string[] = [];
  const successfulCourses: string[] = [];
  const warnings: string[] = [];

  if (student.academicRecord.accountHolds.length > 0) {
    errors.push("Account Hold prevents registration.");
    return { isValid: false, errors, warnings, successfulCourses };
  }

  for (const semesterEntry of schedule.courses) {
    const course = await getCourse(semesterEntry.courseSection.courseId);
    if (!course) {
      errors.push(`Course ${semesterEntry.courseSection.courseId} not found in catalog.`);
      continue;
    }

    const isMet = await evaluate(course.requisite, student.academicRecord, schedule, "PREREQUISITE");

    if (isMet) {
      successfulCourses.push(course.id);
    } else {
      errors.push(`Requisite not met for ${course.id}.`);
    }
  }

  return {
    isValid: errors.length === 0,
    errors,
    warnings,
    successfulCourses,
  };
}

/**
 * Recursively evaluates a Requisite AST against a student's record.
 */
async function evaluate(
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
          return false; // short-circuit
        }
      }
      return true;

    case "OR":
      for (const child of requisite.children) {
        if (await evaluate(child, record, schedule, context, constraints)) {
          return true; // short-circuit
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
        return hasPassedCourse(requisite.courseId, constraints.minGrade, getCompletedCourses(record));

      else if (context === "COREQUISITE")
        return isTakingCourse(requisite.courseId, schedule.courses);

      return false;

    case "ATTRIBUTE":
      switch (requisite.attribute) {
        case "GPA": return compare(record.cumulativeGpa, requisite.comparison, requisite.value as number);
        case "CREDITS": return compare(record.cumulativeCredits, requisite.comparison, requisite.value as number);
        case "STANDING": return record.standing === requisite.value;
        case "MAJOR": return record.programs.some((p) => p.type === "major" && p.name === requisite.value);
      }
      return false;

    case "QUERY":
      const completedCourses = getCompletedCourses(record);
      const matchedCourses: StudentSemesterEntry[] = [];

      for (const entry of completedCourses) {
        const course = await getCourse(entry.courseSection.courseId);
        if (requisite.department && course.department !== requisite.department) continue;
        if (requisite.minNumber && course.number < requisite.minNumber) continue;
        if (requisite.maxNumber && course.number > requisite.maxNumber) continue;
        if (requisite.sbc && !course.SBCs.some(s => s.id === requisite.sbc)) continue;
        if (requisite.exclusions?.includes(course.id)) continue;
        matchedCourses.push(entry);
      }

      const count = matchedCourses.length;
      let credits = 0;
      for (const entry of matchedCourses) {
        const courseObj = await getCourse(entry.courseSection.courseId);
        credits += Array.isArray(courseObj.credits) ? courseObj.credits[1] : courseObj.credits;
      }

      if (requisite.minCount && count < requisite.minCount) return false;
      if (requisite.minCredits && credits < requisite.minCredits) return false;

      return true;

    case "MINIMUM_OF":
      const results = await Promise.all(requisite.children.map(child => evaluate(child, record, schedule, context, constraints)));
      const metCount = results.filter(res => res === true).length;
      return metCount >= requisite.count;

    default:
      return false;
  }
}

//#region Helpers

/** Flattens the nested semester structure into a single list of completed courses. */
function getCompletedCourses(record: AcademicRecord): StudentSemesterEntry[] {
  return record.completedSemesters.flatMap((semester) => semester.courses);
}

/** Checks if a student has passed a specific course with an optional minimum grade. */
function hasPassedCourse(
  courseId: string,
  minGrade: string | undefined,
  completedCourses: StudentSemesterEntry[]
): boolean {
  const entry = completedCourses.find((c) => c.courseSection.courseId === courseId && c.status === "Completed");
  if (!entry?.grade?.isPassing) return false;

  if (minGrade) {
    // A real system needs a robust grade-to-number mapping
    const gradeValue = mapGradeToValue(entry.grade.gradeSymbol);
    const requiredValue = mapGradeToValue(minGrade);
    return gradeValue >= requiredValue;
  }
  return true;
}

/** Checks if a student is planning to take a course in the current schedule. */
function isTakingCourse(
  courseId: string,
  plannedCourses: StudentSemesterEntry[]
): boolean {
  return plannedCourses.some((c) => c.courseSection.courseId === courseId);
}

/** Performs a numeric comparison based on an operator string. */
function compare(value1: number, op: 'gte' | 'lte' | 'eq', value2: number): boolean {
  if (op === 'gte') return value1 >= value2;
  if (op === 'lte') return value1 <= value2;
  return value1 === value2;
}

/** A simplified mapping of grade symbols to numeric values for comparison. */
function mapGradeToValue(grade: string): number {
  const gradeMap: Record<string, number> = {
    'A': 4.0, 'A-': 3.7, 'B+': 3.3, 'B': 3.0, 'B-': 2.7,
    'C+': 2.3, 'C': 2.0, 'C-': 1.7, 'D+': 1.3, 'D': 1.0, 'F': 0.0
  };
  return gradeMap[grade.toUpperCase()] ?? -1;
}