import type {
  AcademicRecord,
  AndNode,
  AttributeNode,
  CourseNode,
  MinimumOfNode,
  OrNode,
  QueryNode,
  Requisite,
  Student,
} from "@app-types";
import { evaluate } from "@/requisites/requisite.service";

/**
 * Format semester ID for display (e.g., 1208 -> "Fall 2020", 67 -> "Transfer")
 */
function formatSemesterDisplay(semesterId: number | null | undefined): string {
  if (!semesterId) return "Unknown";
  if (semesterId === 67) return "Transfer";

  const yearPart = Math.floor(semesterId / 10);
  const semPart = semesterId % 10;
  const year = 2000 + yearPart;
  const term = semPart === 8 ? "Fall" : semPart === 2 ? "Spring" : semPart === 4 ? "Summer I" : "Summer II";

  return `${term} ${year}`;
}

/**
 * Result of evaluating a single requisite node
 */
export interface RequisiteEvaluationResult {
  /** The requisite node being evaluated */
  requisite: Requisite;
  /** Whether this requirement is satisfied */
  satisfied: boolean;
  /** Whether this requirement has been waived */
  waived: boolean;
  /** Specific courses used to satisfy this requirement (for COURSE nodes) */
  coursesUsed?: Array<{
    courseId: string;
    courseName?: string;
    grade?: string;
    credits?: number;
    semester?: string;
  }>;
  /** Child results for AND/OR/MINIMUM_OF nodes */
  children?: RequisiteEvaluationResult[];
  /** Human-readable description of this requirement */
  description?: string;
  /** Progress information (e.g., "2/3 courses completed") */
  progress?: {
    current: number;
    required: number;
    unit: "courses" | "credits" | "points";
  };
}

/**
 * Complete status for a program (major or minor)
 */
export interface ProgramStatus {
  /** Program information */
  program: {
    _id: string;
    name: string;
    code: string;
  };
  /** Admission requirement evaluation */
  admissionStatus: {
    satisfied: boolean;
    waived: boolean;
    details?: RequisiteEvaluationResult;
  };
  /** Degree requirement evaluation */
  degreeStatus: {
    satisfied: boolean;
    percentComplete: number;
    details?: RequisiteEvaluationResult;
  };
}

/**
 * Evaluate a requisite tree and return detailed results with course mappings
 */
async function evaluateRequisiteDetailed(
  requisite: Requisite,
  academicRecord: AcademicRecord,
  waivers: Record<string, boolean>,
): Promise<RequisiteEvaluationResult> {
  // Check if this specific requisite is waived
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const requisiteId = (requisite as any)._id?.toString();
  const isWaived = requisiteId ? waivers[requisiteId] === true : false;

  // If waived, mark as satisfied
  if (isWaived) {
    return {
      requisite,
      satisfied: true,
      waived: true,
      description: getRequisiteDescription(requisite),
    };
  }

  // Create dummy semester for evaluation
  const dummySemester = {
    _id: "dummy",
    semester: 0,
    termGpa: 0,
    credits: 0,
    courses: [],
  };

  // Evaluate using existing evaluate function
  const satisfied = await evaluate(requisite, academicRecord, dummySemester, "PREREQUISITE", waivers);

  // Build detailed result based on requisite type
  const result: RequisiteEvaluationResult = {
    requisite,
    satisfied,
    waived: false,
    description: getRequisiteDescription(requisite),
  };

  // Handle different requisite types
  switch (requisite.type) {
    case "COURSE": {
      // Find if this course has been completed
      const courseReq = requisite as CourseNode;
      const courseId = courseReq.courseId; // Format: "CSE 114", "AMS 151", etc.
      const completedSemesters = academicRecord.completedSemesters || [];

      // Parse courseId into department and number
      const [department, courseNumber] = courseId.split(" ");

      // Find matching course in any completed semester
      const matchingCourses: Array<{
        courseId: string;
        courseName?: string;
        grade?: string;
        credits?: number;
        semester?: string;
      }> = [];

      for (const sem of completedSemesters) {
        if (typeof sem === "string") continue;
        const semesterIdValue = (sem as { semester?: number }).semester;
        const courses = sem.courses || [];

        for (const c of courses) {
          if (typeof c === "string" || !c) continue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const course = c as any;
          // Match by _department and _courseNumber (from import)
          if (course._department === department && course._courseNumber?.toString() === courseNumber) {
            matchingCourses.push({
              courseId,
              courseName: course.courseName || `${department} ${courseNumber}`,
              grade: course.gradeSymbol || course.grade || "N/A",
              credits: course.attemptedCredits || course.credits || 0,
              semester: formatSemesterDisplay(semesterIdValue),
            });
          }
        }
      }

      if (matchingCourses.length > 0) {
        result.coursesUsed = matchingCourses;
      }
      break;
    }

    case "AND":
    case "OR": {
      // Recursively evaluate children
      const nodeWithChildren = requisite as AndNode | OrNode;
      if (nodeWithChildren.children && nodeWithChildren.children.length > 0) {
        result.children = await Promise.all(
          nodeWithChildren.children.map((child: Requisite) =>
            evaluateRequisiteDetailed(child, academicRecord, waivers),
          ),
        );

        // Calculate progress
        const satisfiedCount = result.children.filter((c) => c.satisfied).length;
        result.progress = {
          current: satisfiedCount,
          required: requisite.type === "AND" ? nodeWithChildren.children.length : 1,
          unit: "courses",
        };
      }
      break;
    }

    case "MINIMUM_OF": {
      // Recursively evaluate children
      const minNode = requisite as MinimumOfNode;
      if (minNode.children && minNode.children.length > 0) {
        result.children = await Promise.all(
          minNode.children.map((child: Requisite) => evaluateRequisiteDetailed(child, academicRecord, waivers)),
        );

        // Calculate progress
        const satisfiedCount = result.children.filter((c) => c.satisfied).length;
        const minimum = minNode.count || 1;
        result.progress = {
          current: satisfiedCount,
          required: minimum,
          unit: "courses",
        };
      }
      break;
    }

    case "QUERY": {
      // Query type - find matching courses
      const completedSemesters = academicRecord.completedSemesters || [];
      const matchingCourses = completedSemesters
        .flatMap((sem) => (typeof sem === "string" ? [] : sem.courses || []))
        .filter((c) => {
          if (typeof c === "string" || !c) return false;
          // Simple matching logic - you may need to enhance this based on query structure
          return true; // Placeholder
        });

      if (matchingCourses.length > 0) {
        result.coursesUsed = matchingCourses
          .filter((c): c is Exclude<typeof c, string> => typeof c !== "string" && c !== null)
          .map((c) => ({
            // @ts-expect-error
            courseId: c.courseId || c.course?.courseId || c.course,
            // @ts-expect-error
            courseName: c.courseName || c.course?.name,
            // @ts-expect-error
            grade: c.grade,
            // @ts-expect-error
            credits: c.credits,
          }));
      }
      break;
    }

    case "ATTRIBUTE": {
      // GPA or credit requirements
      result.description = getRequisiteDescription(requisite);
      break;
    }

    case "CONSTRAINT": {
      // CONSTRAINT nodes have a single child that must satisfy the constraint (e.g., min grade)
      // Recursively evaluate the child
      const constraintNode = requisite as { child?: Requisite; minGrade?: string };
      if (constraintNode.child) {
        const childResult = await evaluateRequisiteDetailed(constraintNode.child, academicRecord, waivers);
        result.children = [childResult];

        // Update description to include constraint info
        if (constraintNode.minGrade) {
          result.description = `Maintain minimum grade of ${constraintNode.minGrade}`;
        }

        // Progress is based on the child
        if (childResult.progress) {
          result.progress = childResult.progress;
        }
      }
      break;
    }

    case "CONTEXT": {
      // CONTEXT nodes have a single child (prerequisite vs corequisite context)
      // Recursively evaluate the child
      const contextNode = requisite as { child?: Requisite; context?: string };
      if (contextNode.child) {
        const childResult = await evaluateRequisiteDetailed(contextNode.child, academicRecord, waivers);
        result.children = [childResult];

        // Progress is based on the child
        if (childResult.progress) {
          result.progress = childResult.progress;
        }
      }
      break;
    }

    case "NOT": {
      // NOT nodes have a single child that must NOT be satisfied
      // Recursively evaluate the child
      const notNode = requisite as { child?: Requisite };
      if (notNode.child) {
        const childResult = await evaluateRequisiteDetailed(notNode.child, academicRecord, waivers);
        result.children = [childResult];
      }
      break;
    }
  }

  return result;
}

/**
 * Generate human-readable description for a requisite node
 */
function getRequisiteDescription(requisite: Requisite): string {
  switch (requisite.type) {
    case "COURSE": {
      const courseReq = requisite as CourseNode;
      return `Complete ${courseReq.courseId}`;
    }

    case "AND":
      return "Complete all of the following";

    case "OR":
      return "Complete one of the following";

    case "MINIMUM_OF": {
      const minNode = requisite as MinimumOfNode;
      return `Complete at least ${minNode.count || 1} of the following`;
    }

    case "ATTRIBUTE": {
      const attrNode = requisite as AttributeNode;
      if (attrNode.attribute === "GPA") {
        return `Maintain GPA of ${attrNode.value || "N/A"}`;
      }
      if (attrNode.attribute === "CREDITS") {
        return `Complete ${attrNode.value || "N/A"} credits`;
      }
      return `Requirement: ${attrNode.attribute}`;
    }

    case "QUERY": {
      const queryNode = requisite as QueryNode;
      let desc = "Complete matching courses";
      if (queryNode.department) {
        desc += ` from ${queryNode.department}`;
      }
      if (queryNode.minCredits) {
        desc += ` (min ${queryNode.minCredits} credits)`;
      }
      return desc;
    }

    case "CONSTRAINT": {
      const constraintNode = requisite as { minGrade?: string };
      if (constraintNode.minGrade) {
        return `Maintain minimum grade of ${constraintNode.minGrade}`;
      }
      return "Grade constraint requirement";
    }

    case "CONTEXT": {
      const contextNode = requisite as { context?: string };
      if (contextNode.context) {
        return `${contextNode.context} requirement`;
      }
      return "Context requirement";
    }

    case "NOT":
      return "Must not satisfy";

    default:
      return "Requirement";
  }
}

/**
 * Calculate overall completion percentage for a requisite tree
 */
function calculateCompletionPercentage(result: RequisiteEvaluationResult): number {
  if (result.waived || result.satisfied) {
    return 100;
  }

  if (result.children && result.children.length > 0) {
    const childPercentages = result.children.map(calculateCompletionPercentage);
    const avgPercentage = childPercentages.reduce((sum, p) => sum + p, 0) / childPercentages.length;
    return avgPercentage;
  }

  return 0;
}

/**
 * Get detailed status for all programs in a student's academic record
 */
export async function getStudentDegreeStatus(student: Student): Promise<ProgramStatus[]> {
  // Get academic record
  if (!student.academicRecord || typeof student.academicRecord === "string") {
    return [];
  }

  const academicRecord = student.academicRecord;

  // Build waiver map from degreeRequirementWaivers (for now, empty - needs proper implementation)
  // TODO: Once Waiver schema has a requisite reference field, populate this map
  const waivers: Record<string, boolean> = {};

  // Evaluate each program
  const programs = academicRecord.programs || [];
  const statuses: ProgramStatus[] = [];

  for (const prog of programs) {
    if (typeof prog === "string") continue;

    const programStatus: ProgramStatus = {
      program: {
        _id: prog._id?.toString() || "",
        name: prog.name,
        code: prog.programCode || "",
      },
      admissionStatus: {
        satisfied: true,
        waived: false,
      },
      degreeStatus: {
        satisfied: false,
        percentComplete: 0,
      },
    };

    // Evaluate admission requirements
    if (prog.admissionRequisite) {
      const admissionResult = await evaluateRequisiteDetailed(prog.admissionRequisite, academicRecord, waivers);
      programStatus.admissionStatus = {
        satisfied: admissionResult.satisfied,
        waived: admissionResult.waived,
        details: admissionResult,
      };
    }

    // Evaluate degree requirements
    if (prog.degreeRequisite) {
      const degreeResult = await evaluateRequisiteDetailed(prog.degreeRequisite, academicRecord, waivers);
      const percentComplete = calculateCompletionPercentage(degreeResult);
      programStatus.degreeStatus = {
        satisfied: degreeResult.satisfied,
        percentComplete,
        details: degreeResult,
      };
    }

    statuses.push(programStatus);
  }

  return statuses;
}
