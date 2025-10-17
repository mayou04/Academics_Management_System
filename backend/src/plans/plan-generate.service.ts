import { getCourse } from "@/courses/course.repository";
import { evaluate } from "@/requisites/requisite.service";

import type {
  Student,
  AcademicRecord,
  StudentSemester,
  StudentSemesterEntry,
  Course,
  CourseSection,
  Plan,
  Requisite,
  Program,
} from "@app-types";
import { EnrollmentStatus } from "@app-types/enums";

// Type aliases for our main data structures
type DependencyGraph = Map<string, Set<string>>;
type UnlockScores = Map<string, number>;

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

function isCourse(val: unknown): val is Course {
  return !!val && typeof val === "object" && "courseCode" in val && "credits" in val;
}

function isCourseSection(val: unknown): val is CourseSection {
  return !!val && typeof val === "object" && "_id" in val && "classNbr" in val;
}

/**
 * Generates a full, valid, multi-semester plan that satisfies all of a
 * student's outstanding degree requirements.
 */
export async function generatePlan(student: Student, planConstraints: Plan): Promise<Plan | null> {
  const academicRecord = student.academicRecord;

  if (!academicRecord || typeof academicRecord === "string") {
    console.error("Student has no academic record.");
    return null;
  }

  if (!isAcademicRecord(academicRecord)) {
    console.error("Invalid academic record format.");
    return null;
  }

  const programs = academicRecord.programs?.filter(isProgram) ?? [];
  const program = programs.find((p) => p.type === "Major");

  if (!program) {
    console.error("Student has no major program to plan for.");
    return null;
  }

  // --- 1. One-time analysis at the beginning ---
  const { mandatory, electives } = await analyzeUnsatisfiedRequirements(academicRecord, program.degreeRequisite);
  const avoidedCourses = planConstraints.avoidedCourses ?? [];
  let neededMandatoryIds = new Set([...mandatory].filter((id) => !avoidedCourses.includes(id)));
  // A full implementation would also handle elective planning
  let neededElectiveGroups = [...electives];

  const dependencyGraph = await buildDependencyGraph(neededMandatoryIds);
  const unlockScores = await calculateUnlockScores(dependencyGraph);

  // --- 2. Create a mutable deep copy of the plan to build upon ---
  let currentPlan: Plan = JSON.parse(JSON.stringify(planConstraints));
  const plannedSemesters = currentPlan.semesters?.filter(isStudentSemester) ?? [];

  plannedSemesters.forEach((s) => {
    s.courses = [];
  });

  currentPlan.semesters = plannedSemesters;

  // --- 3. Loop through semesters and generate a plan for each one ---
  for (const semester of plannedSemesters) {
    if (neededMandatoryIds.size === 0 && neededElectiveGroups.length === 0) break;

    const semesterPlan = await generateSemesterPlan(
      academicRecord,
      currentPlan,
      semester,
      neededMandatoryIds,
      unlockScores,
    );

    // Replace the old semester object with the newly populated one
    currentPlan.semesters = currentPlan.semesters?.map((s) => {
      if (!isStudentSemester(s)) return s;
      return s.semester === semester.semester ? semesterPlan : s;
    });

    // Update the set of needed courses based on what was just planned
    const entries = semesterPlan.courses?.filter(isStudentSemesterEntry) ?? [];
    entries.forEach((entry) => {
      const courseSection = entry.courseSection;
      if (!isCourseSection(courseSection)) return;

      // @ts-expect-error IGNORE faoisjf
      const course = courseSection.course;
      if (!course) return;

      if (typeof course === "string") {
        neededMandatoryIds.delete(course);
      } else if (isCourse(course)) {
        neededMandatoryIds.delete(course.courseCode);
      }
    });
  }

  // A final validation check is prudent
  if (neededMandatoryIds.size > 0) {
    console.warn("Planner could not satisfy all mandatory requirements:", [...neededMandatoryIds]);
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
  unlockScores: UnlockScores,
): Promise<StudentSemester> {
  const populatedSemester: StudentSemester = {
    ...targetSemester,
    courses: [...(targetSemester.courses?.filter(isStudentSemesterEntry) ?? [])],
  };

  const existingEntries = populatedSemester.courses?.filter(isStudentSemesterEntry) ?? [];
  let currentWorkload = existingEntries.reduce((sum: number, entry) => {
    const courseSection = entry.courseSection;
    if (!isCourseSection(courseSection)) return sum;

    // @ts-expect-error IGNORE faoisjf
    const course = courseSection.course;
    if (!course || typeof course === "string") return sum;
    if (!isCourse(course)) return sum;

    return sum + (entry.workload ?? course.credits);
  }, 0);

  const workloadLimit = currentPlan.workloadLimits?.[targetSemester.semester.toString()] ?? 19;

  // Find courses whose prerequisites are met by historical + already planned courses
  let placeableMandatory = await findPlaceableCourses(neededMandatoryIds, baseRecord, currentPlan);

  // Prioritize courses that are desired, then by unlock score
  const desiredCourses = currentPlan.desiredCourses ?? [];
  placeableMandatory.sort((a, b) => {
    const isADesired = desiredCourses.includes(a.courseCode);
    const isBDesired = desiredCourses.includes(b.courseCode);
    if (isADesired !== isBDesired) return isADesired ? -1 : 1;
    return (unlockScores.get(b.courseCode) ?? 0) - (unlockScores.get(a.courseCode) ?? 0);
  });

  for (const course of placeableMandatory) {
    const courseWorkload = course.credits; // Simplified; could use student's custom workload
    if (currentWorkload + courseWorkload > workloadLimit) continue;

    // In a real system, you would find an actual CourseSection for the semester
    const mockCourseSection: CourseSection = {
      _id: "mock-section-id",
      course,
      classNbr: 0,
      semester: targetSemester.semester,
      sectionNumber: 1,
      type: "LEC",
      meetingTimes: [],
      instructionMode: "IN_PERSON",
      courseStatus: "OPEN",
      waitlistCapacity: 0,
      capacity: 0,
    };

    const newEntry: StudentSemesterEntry = {
      _id: `temp-${Math.random()}`,
      courseSection: mockCourseSection,
      status: EnrollmentStatus.PLANNED,
    };

    if (!populatedSemester.courses) {
      populatedSemester.courses = [];
    }
    populatedSemester.courses.push(newEntry);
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
  requisite: Requisite,
): Promise<{ mandatory: Set<string>; electives: Requisite[] }> {
  const mandatory = new Set<string>();
  const electives: Requisite[] = [];

  async function findNeeds(node: Requisite): Promise<void> {
    // Check against an empty schedule as we only care about historical completion here
    const mockSemester: StudentSemester = {
      _id: "mock",
      semester: 0,
      termGpa: 0,
      credits: 0,
      courses: [],
    };
    const isMet = await evaluate(node, record, mockSemester, "PREREQUISITE");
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
  currentPlan: Plan,
): Promise<Course[]> {
  const placeable: Course[] = [];

  // Create a projected academic record that includes already planned courses
  const plannedSemesters = currentPlan.semesters?.filter(isStudentSemester) ?? [];
  const completedSemesters = baseRecord.completedSemesters?.filter(isStudentSemester) ?? [];

  const projectedRecord: AcademicRecord = {
    ...baseRecord,
    completedSemesters: [...completedSemesters, ...plannedSemesters],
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
      const mockSemester: StudentSemester = {
        _id: "mock",
        semester: 0,
        termGpa: 0,
        credits: 0,
        courses: [],
      };
      if (await evaluate(prereqContext, projectedRecord, mockSemester, "PREREQUISITE")) {
        placeable.push(course);
      }
    }
  }
  return placeable;
}

/** Recursively extracts all course IDs from a requisite tree. */
function getPrereqCourseIdsFromNode(requisite: Requisite): Set<string> {
  const ids = new Set<string>();
  function find(node: Requisite): void {
    if (node.type === "COURSE") ids.add(node.courseId);
    if ("children" in node && node.children) node.children.forEach(find);
    if ("child" in node && node.child) find(node.child);
  }
  find(requisite);
  return ids;
}
