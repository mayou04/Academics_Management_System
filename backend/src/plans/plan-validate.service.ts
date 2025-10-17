import type {
  Student,
  Plan,
  PlanValidationResult,
  AcademicRecord,
  DegreeAuditResult,
  RequirementStatus,
  StudentSemester,
  StudentSemesterEntry,
  CourseSection,
  Program,
  Course,
} from "@app-types";
import { evaluate, validateScheduleAgainstRecord } from "@/requisites/requisite.service";

// Type guards
function isAcademicRecord(val: unknown): val is AcademicRecord {
  return !!val && typeof val === "object" && "_id" in val;
}

function isProgram(val: unknown): val is Program {
  return !!val && typeof val === "object" && "name" in val && "degreeRequisite" in val;
}

function isStudentSemester(val: unknown): val is StudentSemester {
  return !!val && typeof val === "object" && "semester" in val;
}

function isStudentSemesterEntry(val: unknown): val is StudentSemesterEntry {
  return !!val && typeof val === "object" && "courseSection" in val;
}

function isCourseSection(val: unknown): val is CourseSection {
  return !!val && typeof val === "object" && "_id" in val && "classNbr" in val;
}

function isCourse(val: unknown): val is Course {
  return !!val && typeof val === "object" && "courseCode" in val && "credits" in val;
}

/**
 * Validates a student's entire multi-semester plan and generates a
 * projected degree audit.
 */
export async function validatePlan(student: Student, plan: Plan): Promise<PlanValidationResult> {
  const allErrors: string[] = [];

  const academicRecord = student.academicRecord;
  if (!academicRecord || typeof academicRecord === "string" || !isAcademicRecord(academicRecord)) {
    return {
      isValid: false,
      errors: ["Invalid or missing academic record"],
      degreeAuditResult: {
        projectedGpa: 0,
        projectedCredits: 0,
        requirementResults: [],
      },
      nonContributingCourses: [],
    };
  }

  // 1. Create a deep copy of the academic record to modify as we project into the future.
  let projectedRecord: AcademicRecord = JSON.parse(JSON.stringify(academicRecord));

  // 2. Loop through each semester in the plan, validating and updating the projected record.
  const plannedSemesters = plan.semesters?.filter(isStudentSemester) ?? [];

  for (const semester of plannedSemesters) {
    const result = await validateScheduleAgainstRecord(semester, projectedRecord);

    if (result.errors.length > 0) {
      // Add context to the errors - semester is just a number reference
      const semesterErrors = result.errors.map((e) => `[Semester ${semester.semester}]: ${e}`);
      allErrors.push(...semesterErrors);
    }

    // --- Update the projected record with the courses from this semester ---
    // This simulates the student passing all courses in the semester.
    if (!projectedRecord.completedSemesters) {
      projectedRecord.completedSemesters = [];
    }
    projectedRecord.completedSemesters.push(semester);

    let creditsEarned = 0;
    const entries = semester.courses?.filter(isStudentSemesterEntry) ?? [];
    for (const entry of entries) {
      const courseSection = entry.courseSection;
      if (!isCourseSection(courseSection)) continue;

      // @ts-expect-error IGNORE faoisjf
      const course = courseSection.course;
      if (!course || typeof course === "string") continue;
      if (isCourse(course)) {
        creditsEarned += course.credits;
      }
    }
    projectedRecord.cumulativeCredits += creditsEarned;
    // A full implementation would also recalculate projected GPA.
  }

  // 3. Perform the final degree audit against the fully projected record.
  const degreeAuditResult = await generateDegreeAudit(projectedRecord);

  // 4. Identify non-contributing courses by passing the original student and plan.
  const nonContributingCourses = await findNonContributingCourses(student, plan, degreeAuditResult);

  return {
    isValid: allErrors.length === 0,
    errors: allErrors,
    degreeAuditResult,
    nonContributingCourses,
  };
}

/**
 * Helper to generate the final degree audit status.
 */
async function generateDegreeAudit(finalRecord: AcademicRecord): Promise<DegreeAuditResult> {
  const requirementResults: RequirementStatus[] = [];

  const programs = finalRecord.programs?.filter(isProgram) ?? [];

  for (const program of programs) {
    const mockSemester: StudentSemester = {
      _id: "mock",
      semester: 0,
      termGpa: 0,
      credits: 0,
      courses: [],
    };

    const isSatisfied = await evaluate(program.degreeRequisite, finalRecord, mockSemester, "PREREQUISITE");

    requirementResults.push({
      description: `${program.name} Requirements`,
      requirement: program.degreeRequisite,
      isSatisfied,
      satisfyingCourses: [], // This could be populated by a more detailed traversal
    });
  }

  return {
    projectedGpa: finalRecord.cumulativeGpa, // Assuming GPA was recalculated
    projectedCredits: finalRecord.cumulativeCredits,
    requirementResults,
  };
}

/**
 * Identifies courses in a plan that do not contribute to satisfying degree
 * or prerequisite requirements.
 *
 * @param student The student record, used as the baseline for audits.
 * @param plan The original, full plan to analyze.
 * @param originalAuditResult The audit result of the original full plan.
 * @returns A list of non-contributing course IDs.
 */
async function findNonContributingCourses(
  student: Student,
  plan: Plan,
  originalAuditResult: DegreeAuditResult,
): Promise<string[]> {
  const nonContributingCourseIds: string[] = [];

  const plannedSemesters = plan.semesters?.filter(isStudentSemester) ?? [];
  const allCoursesInPlan = plannedSemesters.flatMap((s) => {
    const entries = s.courses?.filter(isStudentSemesterEntry) ?? [];
    return entries
      .map((e) => {
        const courseSection = e.courseSection;
        if (!courseSection) return null;
        if (typeof courseSection === "string") return courseSection;
        if (!isCourseSection(courseSection)) return null;

        // @ts-expect-error IGNORE faoisjf
        const course = courseSection.course;
        if (!course) return null;
        if (typeof course === "string") return course;
        if (isCourse(course)) {
          return course.courseCode;
        }
        return null;
      })
      .filter((code): code is string => code !== null);
  });

  // Test each course by temporarily removing it
  for (const courseIdToRemove of allCoursesInPlan) {
    // 1. Create a deep copy of the plan with the target course removed
    const testPlan: Plan = JSON.parse(JSON.stringify(plan));
    const testSemesters = testPlan.semesters?.filter(isStudentSemester) ?? [];

    for (const semester of testSemesters) {
      const entries = semester.courses?.filter(isStudentSemesterEntry) ?? [];
      semester.courses = entries.filter((e) => {
        const courseSection = e.courseSection;
        if (!courseSection) return false;
        if (typeof courseSection === "string") return courseSection !== courseIdToRemove;
        if (!isCourseSection(courseSection)) return true;

        // @ts-expect-error IGNORE faoisjf
        const course = courseSection.course;
        if (!course) return true;
        if (typeof course === "string") return course !== courseIdToRemove;
        if (isCourse(course)) {
          return course.courseCode !== courseIdToRemove;
        }
        return true;
      });
    }

    // 2. Re-run the degree audit on this temporary, reduced plan
    const testAuditResult = await projectAndAuditPlan(student, testPlan);

    // 3. Compare the outcomes
    if (areAuditsEquivalent(originalAuditResult, testAuditResult)) {
      nonContributingCourseIds.push(courseIdToRemove);
    }
  }

  return [...new Set(nonContributingCourseIds)]; // Return unique course IDs
}

/**
 * A helper that runs the full plan projection and degree audit logic.
 * This is used to generate an audit result for a given plan variation.
 * @param student The base student record.
 * @param plan The plan to audit.
 * @returns A promise that resolves to the DegreeAuditResult.
 */
async function projectAndAuditPlan(student: Student, plan: Plan): Promise<DegreeAuditResult> {
  const academicRecord = student.academicRecord;
  if (!academicRecord || typeof academicRecord === "string" || !isAcademicRecord(academicRecord)) {
    return {
      projectedGpa: 0,
      projectedCredits: 0,
      requirementResults: [],
    };
  }

  // makes a deep copy
  const projectedRecord: AcademicRecord = JSON.parse(JSON.stringify(academicRecord));

  const plannedSemesters = plan.semesters?.filter(isStudentSemester) ?? [];

  for (const semester of plannedSemesters) {
    // Simulate completing the courses to update the record
    if (!projectedRecord.completedSemesters) {
      projectedRecord.completedSemesters = [];
    }
    projectedRecord.completedSemesters.push(semester);

    const entries = semester.courses?.filter(isStudentSemesterEntry) ?? [];
    const creditsEarned = entries.reduce((sum: number, entry) => {
      const courseSection = entry.courseSection;
      if (!isCourseSection(courseSection)) return sum;

      // @ts-expect-error IGNORE faoisjf
      const course = courseSection.course;
      if (!course || typeof course === "string") return sum;
      if (isCourse(course)) {
        return sum + course.credits;
      }
      return sum;
    }, 0);

    projectedRecord.cumulativeCredits += creditsEarned;
  }

  // Generate and return the final audit
  return await generateDegreeAudit(projectedRecord);
}

/**
 * Compares two degree audit results to see if they are functionally equivalent.
 * Equivalence is defined as having the same satisfaction status for all requirements.
 * @param auditA The first audit result.
 * @param auditB The second audit result.
 * @returns True if the audits are equivalent, false otherwise.
 */
function areAuditsEquivalent(auditA: DegreeAuditResult, auditB: DegreeAuditResult): boolean {
  if (auditA.requirementResults.length !== auditB.requirementResults.length) {
    return false;
  }

  for (const resultA of auditA.requirementResults) {
    // Find the corresponding requirement in the second audit
    const resultB = auditB.requirementResults.find((r) => r.description === resultA.description);

    // If the requirement is missing or the satisfaction status differs, they are not equivalent
    if (!resultB || resultA.isSatisfied !== resultB.isSatisfied) {
      return false;
    }
  }

  return true;
}
