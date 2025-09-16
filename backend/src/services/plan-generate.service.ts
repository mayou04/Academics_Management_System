import { getCourse } from "@/repositories/course.repository";
import { evaluate } from "@/services/requisite.service";

import { Student, AcademicRecord, StudentSemester, Course, Plan } from "@/types/models.types";
import { Requisite } from "@/types/requisite.types";
import { EnrollmentStatus } from "@/types/enums";

// Type aliases for our main data structures
type DependencyGraph = Map<string, Set<string>>;
type UnlockScores = Map<string, number>;

/**
 * Generates a full, valid, multi-semester plan that satisfies all of a
 * student's outstanding degree requirements.
 */
export async function generatePlan(
  student: Student,
  planConstraints: Plan
): Promise<Plan | null> {
  const academicRecord = student.academicRecord;
  const program = academicRecord.programs.find((p) => p.type === "Major");
  if (!program) {
    console.error("Student has no major program to plan for.");
    return null;
  }

  // --- 1. One-time analysis at the beginning ---
  const { mandatory, electives } = await analyzeUnsatisfiedRequirements(
    academicRecord,
    program.requisite
  );
  let neededMandatoryIds = new Set(
    [...mandatory].filter((id) => !planConstraints.avoidedCourses.includes(id))
  );
  // A full implementation would also handle elective planning
  let neededElectiveGroups = [...electives];

  const dependencyGraph = await buildDependencyGraph(neededMandatoryIds);
  const unlockScores = await calculateUnlockScores(dependencyGraph);

  // --- 2. Create a mutable deep copy of the plan to build upon ---
  // In a real implementation, use a library like lodash.cloneDeep for safety.
  let currentPlan = JSON.parse(JSON.stringify(planConstraints));
  currentPlan.semesters.forEach((s: StudentSemester) => (s.courseEntries = []));

  // --- 3. Loop through semesters and generate a plan for each one ---
  for (const semester of currentPlan.semesters) {
    if (neededMandatoryIds.size === 0 && neededElectiveGroups.length === 0) break;

    const semesterPlan = await generateSemesterPlan(
      academicRecord,
      currentPlan,
      semester,
      neededMandatoryIds,
      unlockScores
    );

    // Replace the old semester object with the newly populated one
    currentPlan.semesters = currentPlan.semesters.map((s: StudentSemester) =>
      s.semester.id === semester.semester.id ? semesterPlan : s
    );

    // Update the set of needed courses based on what was just planned
    semesterPlan.courseEntries.forEach((entry) => {
      neededMandatoryIds.delete(entry.courseSection.course.id);
    });
  }

  // A final validation check is prudent
  if (neededMandatoryIds.size > 0) {
    console.warn(
      "Planner could not satisfy all mandatory requirements:",
      [...neededMandatoryIds]
    );
    return null; // Or return the partial plan
  }

  return currentPlan;
}

/**
 * Generates a schedule for a single semester based on outstanding requirements.
 */
export async function generateSemesterPlan(
  baseRecord: AcademicRecord,
  currentPlan: Plan,
  targetSemester: StudentSemester,
  neededMandatoryIds: Set<string>,
  unlockScores: UnlockScores
): Promise<StudentSemester> {
  const populatedSemester: StudentSemester = {
    ...targetSemester,
    courseEntries: [...targetSemester.courseEntries],
  };

  let currentWorkload = populatedSemester.courseEntries.reduce(
    (sum, entry) => sum + (entry.workload ?? entry.courseSection.course.credits),
    0
  );

  const workloadLimit =
    currentPlan.workloadLimits[targetSemester.semester.id.toString()] ?? 19;

  // Find courses whose prerequisites are met by historical + already planned courses
  let placeableMandatory = await findPlaceableCourses(
    neededMandatoryIds,
    baseRecord,
    currentPlan
  );

  // Prioritize courses that are desired, then by unlock score
  placeableMandatory.sort((a, b) => {
    const isADesired = currentPlan.desiredCourses.includes(a.id);
    const isBDesired = currentPlan.desiredCourses.includes(b.id);
    if (isADesired !== isBDesired) return isADesired ? -1 : 1;
    return (unlockScores.get(b.id) ?? 0) - (unlockScores.get(a.id) ?? 0);
  });

  for (const course of placeableMandatory) {
    const courseWorkload = course.credits; // Simplified; could use student's custom workload
    if (currentWorkload + courseWorkload > workloadLimit) continue;

    // In a real system, you would find an actual CourseSection for the semester
    const mockCourseSection = { course } as any;

    populatedSemester.courseEntries.push({
      id: Math.random(), // Placeholder ID
      courseSection: mockCourseSection,
      status: EnrollmentStatus.PLANNED,
    });
    currentWorkload += courseWorkload;
  }

  // --- Phase 2: Fill remaining space with Electives (placeholder for complex logic) ---

  return populatedSemester;
}

// =============================================================================
// ## Core Helper Functions ##
// =============================================================================

/** Analyzes the requirement AST to categorize unsatisfied needs. */
async function analyzeUnsatisfiedRequirements(
  record: AcademicRecord,
  requisite: Requisite
): Promise<{ mandatory: Set<string>; electives: Requisite[] }> {
  const mandatory = new Set<string>();
  const electives: Requisite[] = [];

  async function findNeeds(node: Requisite) {
    // Check against an empty schedule as we only care about historical completion here
    const isMet = await evaluate(node, record, { courseEntries: [] } as any, "PREREQUISITE");
    if (isMet) return;

    switch (node.type) {
      case "COURSE":
        mandatory.add(node.courseId);
        break;
      case "MINIMUM_OF":
      case "QUERY":
        electives.push(node);
        break;
      case "AND":
      case "OR":
        await Promise.all(node.children.map((child) => findNeeds(child)));
        break;
      case "NOT":
      case "CONTEXT":
      case "CONSTRAINT":
        await findNeeds(node.child);
        break;
    }
  }
  await findNeeds(requisite);
  return { mandatory, electives };
}

/** Builds a dependency graph where an edge A -> B means B depends on A. */
async function buildDependencyGraph(courseIds: Set<string>): Promise<DependencyGraph> {
  const graph: DependencyGraph = new Map();
  courseIds.forEach((id) => graph.set(id, new Set()));

  for (const id of courseIds) {
    const course = await getCourse(id);
    if (course) {
      const prereqIds = getPrereqCourseIdsFromNode(course.requisite);
      prereqIds.forEach((prereqId) => {
        if (graph.has(prereqId)) {
          graph.get(prereqId)!.add(id);
        }
      });
    }
  }
  return graph;
}

/** Recursively calculates an "unlock score" for each course with memoization. */
async function calculateUnlockScores(graph: DependencyGraph): Promise<UnlockScores> {
  const scores = new Map<string, number>();
  const memo = new Map<string, number>();

  const getScore = (courseId: string): number => {
    if (memo.has(courseId)) return memo.get(courseId)!;

    let score = 1; // A course is worth at least 1 (for itself)
    const dependents = graph.get(courseId) ?? new Set();
    for (const dependentId of dependents) {
      score += getScore(dependentId);
    }

    memo.set(courseId, score);
    return score;
  };

  for (const id of graph.keys()) {
    scores.set(id, getScore(id));
  }
  return scores;
}

/** Finds courses from a given set whose prerequisites are met by the current plan. */
async function findPlaceableCourses(
  neededCourseIds: Set<string>,
  baseRecord: AcademicRecord,
  currentPlan: Plan
): Promise<Course[]> {
  const placeable: Course[] = [];

  // Create a projected academic record that includes already planned courses
  const projectedRecord: AcademicRecord = {
    ...baseRecord,
    completedSemesters: [
      ...baseRecord.completedSemesters,
      ...currentPlan.semesters, // Treat planned semesters as completed for this check
    ],
  };

  for (const courseId of neededCourseIds) {
    const course = await getCourse(courseId);
    if (course) {
      const prereqContext: Requisite = {
        type: "CONTEXT",
        context: "PREREQUISITE",
        child: course.requisite,
      };
      // Evaluate against the projected record and an empty schedule for this check
      if (await evaluate(prereqContext, projectedRecord, { courseEntries: [] } as any, "PREREQUISITE")) {
        placeable.push(course);
      }
    }
  }
  return placeable;
}

/** Recursively extracts all course IDs from a requisite tree. */
function getPrereqCourseIdsFromNode(requisite: Requisite): Set<string> {
  const ids = new Set<string>();
  function find(node: Requisite) {
    if (node.type === "COURSE") ids.add(node.courseId);
    if ("children" in node && node.children) node.children.forEach(find);
    if ("child" in node && node.child) find(node.child);
  }
  find(requisite);
  return ids;
}