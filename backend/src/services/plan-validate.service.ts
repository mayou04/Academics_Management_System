import {
  Student,
  Plan,
  PlanValidationResult,
  AcademicRecord,
  DegreeAuditResult,
  RequirementStatus,
} from "@/types/models.types";
import { evaluate, validateScheduleAgainstRecord } from "./requisite.service";

/**
 * Validates a student's entire multi-semester plan and generates a
 * projected degree audit.
 */
export async function validatePlan(
  student: Student,
  plan: Plan
): Promise<PlanValidationResult> {
  const allErrors: string[] = [];

  // 1. Create a deep copy of the academic record to modify as we project into the future.
  // Using JSON.parse/stringify is a simple way to deep clone.
  let projectedRecord: AcademicRecord = JSON.parse(
    JSON.stringify(student.academicRecord)
  );

  // 2. Loop through each semester in the plan, validating and updating the projected record.
  for (const semester of plan.semesters) {
    const result = await validateScheduleAgainstRecord(semester, projectedRecord);

    if (result.errors.length > 0) {
      // Add context to the errors
      const semesterErrors = result.errors.map(
        (e) => `[${semester.semester.term} ${semester.semester.year}]: ${e}`
      );
      allErrors.push(...semesterErrors);
    }

    // --- Update the projected record with the courses from this semester ---
    // This simulates the student passing all courses in the semester.
    projectedRecord.completedSemesters.push(semester);
    let creditsEarned = 0;
    for (const entry of semester.courseEntries) {
      creditsEarned += entry.courseSection.course.credits;
    }
    projectedRecord.cumulativeCredits += creditsEarned;
    // A full implementation would also recalculate projected GPA.
  }

  // 3. Perform the final degree audit against the fully projected record.
  const degreeAuditResult = await generateDegreeAudit(projectedRecord);

  // 4. Identify non-contributing courses by passing the original student and plan.
  const nonContributingCourses = await findNonContributingCourses(
    student,
    plan,
    degreeAuditResult
  );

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

  for (const program of finalRecord.programs) {
    const isSatisfied = await evaluate(
      program.requisite,
      finalRecord,
      { courseEntries: [] } as any, // Empty schedule for this check
      "PREREQUISITE"
    );

    requirementResults.push({
      description: `${program.name} Requirements`,
      requirement: program.requisite,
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
  originalAuditResult: DegreeAuditResult
): Promise<string[]> {
  const nonContributingCourseIds: string[] = [];
  const allCoursesInPlan = plan.semesters.flatMap((s) =>
    s.courseEntries.map((e) => e.courseSection.course.id)
  );

  // Test each course by temporarily removing it
  for (const courseIdToRemove of allCoursesInPlan) {
    // 1. Create a deep copy of the plan with the target course removed
    const testPlan: Plan = JSON.parse(JSON.stringify(plan));
    for (const semester of testPlan.semesters) {
      semester.courseEntries = semester.courseEntries.filter(
        (e) => e.courseSection.course.id !== courseIdToRemove
      );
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
  // makes a deep copy
  const projectedRecord: AcademicRecord = JSON.parse(JSON.stringify(student.academicRecord));

  for (const semester of plan.semesters) {
    // Simulate completing the courses to update the record
    projectedRecord.completedSemesters.push(semester);
    const creditsEarned = semester.courseEntries.reduce(
      (sum, entry) => sum + entry.courseSection.course.credits,
      0
    );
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
    const resultB = auditB.requirementResults.find(
      (r) => r.description === resultA.description
    );

    // If the requirement is missing or the satisfaction status differs, they are not equivalent
    if (!resultB || resultA.isSatisfied !== resultB.isSatisfied) {
      return false;
    }
  }

  return true;
}