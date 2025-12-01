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
import { ComparisonOps } from "@shared/_legacy";
import { UniversityRequirementModel } from "@/db/academic.schema";

/**
 * Convert letter grade to GPA points (4.0 scale)
 */
function gradeToGPA(grade: string): number {
  const gradeMap: Record<string, number> = {
    A: 4.0,
    "A-": 3.7,
    "B+": 3.3,
    B: 3.0,
    "B-": 2.7,
    "C+": 2.3,
    C: 2.0,
    "C-": 1.7,
    "D+": 1.3,
    D: 1.0,
    F: 0.0,
    P: 2.0, // Pass is typically equivalent to C
  };
  return gradeMap[grade.toUpperCase()] ?? 0.0;
}

/**
 * Check if a grade meets the minimum requirement
 */
function meetsMinimumGrade(actualGrade: string, minGrade: string): boolean {
  // Special cases
  if (actualGrade === "P" || actualGrade === "S") return true; // Pass/Satisfactory always meets requirement
  if (actualGrade === "IP" || actualGrade === "R" || actualGrade === "N/A" || actualGrade === "W") return false;

  const actualGPA = gradeToGPA(actualGrade);
  const minGPA = gradeToGPA(minGrade);
  return actualGPA >= minGPA;
}

/**
 * Format semester ID for display (e.g., 1208 -> "Fall 2020", 67 -> "Transfer")
 */
function formatSemesterDisplay(semesterId: number | null | undefined): string {
  if (!semesterId) return "Unknown";
  if (semesterId === 67) return "Transfer";

  const yearPart = Math.floor(semesterId / 10);
  const semPart = semesterId % 10;
  const year = 1900 + yearPart;
  const term =
    semPart === 8
      ? "Fall"
      : semPart === 2
        ? "Spring"
        : semPart === 4
          ? "Summer I"
          : semPart === 1
            ? "Winter"
            : semPart === 5
              ? "Spring"
              : semPart === 6
                ? "Summer I"
                : "Summer II";

  return `${term} ${year}`;
}

/**
 * Compare two numeric values using a comparison operator
 */
function compareValue(actual: number, operator: ComparisonOps | string, expected: number): boolean {
  // Normalize comparison operator (YAMLs use "GTE" but enum uses ">=")
  const normalizedOp = typeof operator === "string" ? operator.toLowerCase() : operator;

  switch (normalizedOp) {
    case ComparisonOps.gte:
    case "gte":
      return actual >= expected;
    case ComparisonOps.lte:
    case "lte":
      return actual <= expected;
    case ComparisonOps.eq:
    case "eq":
      return actual === expected;
    default:
      return false;
  }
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
    unit: "courses" | "credits" | "points" | "requirements";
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
    type?: string;
    degree?: string;
    isPlanned?: boolean;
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

  // Build detailed result based on requisite type
  // Initialize result - satisfied will be calculated based on node type
  const result: RequisiteEvaluationResult = {
    requisite,
    satisfied: false, // Will be updated based on node type evaluation
    waived: false,
    description: getRequisiteDescription(requisite),
  };

  // Handle different requisite types
  switch (requisite.type) {
    case "COURSE": {
      // Find if this course has been completed
      const courseReq = requisite as CourseNode;
      const courseId = courseReq.courseId; // Format: "CSE 114", "AMS 151", etc.

      // Check if this course is waived
      const isWaivedCourse = waivers[courseId] === true;
      if (isWaivedCourse) {
        // Find the waiver details to get credits
        const waiverDetails = academicRecord.degreeRequirementWaivers?.find(
          (w) => typeof w !== "string" && w.courseId === courseId,
        );

        result.waived = true;
        result.satisfied = true;
        result.coursesUsed = [
          {
            courseId,
            courseName: undefined,
            grade: waiverDetails && typeof waiverDetails !== "string" ? waiverDetails.grade || "Waived" : "Waived",
            credits: waiverDetails && typeof waiverDetails !== "string" ? waiverDetails.credits : undefined,
            semester: "Waived",
          },
        ];
        break;
      }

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

        // Skip transfer courses (semester ID 67)
        if (semesterIdValue === 67) {
          continue;
        }

        const courses = sem.courses || [];

        for (const c of courses) {
          if (typeof c === "string" || !c) continue;
          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const course = c as any;
          // Match by _department and _courseNumber (from import)
          if (course._department === department && course._courseNumber?.toString() === courseNumber) {
            // Use courseName if it exists and is different from courseId, otherwise use courseId
            const courseName = course.courseName && course.courseName !== courseId ? course.courseName : undefined;
            matchingCourses.push({
              courseId,
              courseName,
              grade: course.gradeSymbol || course.grade || "N/A",
              credits: course.attemptedCredits || course.credits || 0,
              semester: formatSemesterDisplay(semesterIdValue),
            });
          }
        }
      }

      if (matchingCourses.length > 0) {
        result.coursesUsed = matchingCourses;
        // Check if any matching course has a valid passing grade
        // Grades like "IP", "R", "N/A" mean the course is in progress or not completed
        const hasPassingGrade = matchingCourses.some(
          (c) => c.grade && c.grade !== "IP" && c.grade !== "R" && c.grade !== "N/A" && c.grade !== "W",
        );
        if (hasPassingGrade) {
          result.satisfied = true;
        }
      }
      break;
    }

    case "AND":
    case "OR": {
      // Recursively evaluate children
      const nodeWithChildren = requisite as AndNode | OrNode;
      if (nodeWithChildren.children && nodeWithChildren.children.length > 0) {
        const allChildren = await Promise.all(
          nodeWithChildren.children.map((child: Requisite) =>
            evaluateRequisiteDetailed(child, academicRecord, waivers),
          ),
        );

        // Calculate progress
        const satisfiedCount = allChildren.filter((c) => c.satisfied).length;

        // Determine the unit based on children types
        let progressUnit: "courses" | "credits" | "requirements" = "requirements";
        if (allChildren.every((c) => c.requisite.type === "COURSE")) {
          progressUnit = "courses";
        } else if (allChildren.some((c) => c.progress?.unit === "credits")) {
          progressUnit = "credits";
        }

        result.progress = {
          current: satisfiedCount,
          required: requisite.type === "AND" ? nodeWithChildren.children.length : 1,
          unit: progressUnit,
        };

        // Update satisfied based on children
        if (requisite.type === "AND") {
          result.satisfied = satisfiedCount === nodeWithChildren.children.length;
          result.children = allChildren;
        } else {
          result.satisfied = satisfiedCount >= 1;
          // For OR nodes: if satisfied, only show the satisfied children to reduce clutter
          // if not satisfied, show all options
          result.children = result.satisfied ? allChildren.filter((c) => c.satisfied || c.waived) : allChildren;
        }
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

        // Determine the unit based on children types
        let progressUnit: "courses" | "credits" | "requirements" = "requirements";
        if (result.children.every((c) => c.requisite.type === "COURSE")) {
          progressUnit = "courses";
        } else if (result.children.some((c) => c.progress?.unit === "credits")) {
          progressUnit = "credits";
        }

        result.progress = {
          current: satisfiedCount,
          required: minimum,
          unit: progressUnit,
        };

        // Update satisfied based on minimum
        result.satisfied = satisfiedCount >= minimum;

        // For MINIMUM_OF nodes: if satisfied, only show the satisfied children to reduce clutter
        // if not satisfied, show all options
        if (result.satisfied) {
          result.children = result.children.filter((c) => c.satisfied || c.waived);
        }
      }
      break;
    }

    case "QUERY": {
      // Query type - find matching courses by department, SBC, or other criteria
      const queryNode = requisite as QueryNode;
      const completedSemesters = academicRecord.completedSemesters || [];
      const coursesUsed: Array<{
        courseId: string;
        courseName?: string;
        grade?: string;
        credits?: number;
        semester?: string;
      }> = [];

      // Match courses by department, SBC, level range, etc.
      for (const sem of completedSemesters) {
        if (typeof sem === "string") continue;
        const semesterIdValue = (sem as { semester?: number }).semester;

        // Skip transfer courses (semester ID 67)
        if (semesterIdValue === 67) {
          continue;
        }

        const semesterCourses = sem.courses || [];

        for (const c of semesterCourses) {
          if (typeof c === "string" || !c) continue;

          // eslint-disable-next-line @typescript-eslint/no-explicit-any
          const course = c as any;

          // Match by department if specified in query
          if (queryNode.department && course._department !== queryNode.department) {
            continue;
          }

          // Match by course level range if specified
          const courseNumber = parseInt(course._courseNumber?.toString() || "0", 10);
          if (queryNode.minNumber && courseNumber < queryNode.minNumber) {
            continue;
          }
          if (queryNode.maxNumber && courseNumber > queryNode.maxNumber) {
            continue;
          }

          // Match by SBC if specified - need to check if course has the SBC
          // SBC info is stored in the populated courseSection.course.sbcs array
          if (queryNode.sbc) {
            let courseSbcs: string[] = [];

            // Try to access populated courseSection.course.sbcs
            if (course.courseSection) {
              const courseSection = course.courseSection;
              // Check if courseSection is an object (populated) vs string (just ID)
              // After .toObject(), if it's just an ID it might be a string or have only _id
              const isCourseSectionObject =
                typeof courseSection === "object" && courseSection !== null && "course" in courseSection;

              if (isCourseSectionObject) {
                const courseDoc = courseSection.course;
                // Check if course is a populated object with sbcs field
                const isCourseObject = typeof courseDoc === "object" && courseDoc !== null && "sbcs" in courseDoc;

                if (isCourseObject) {
                  courseSbcs = Array.isArray(courseDoc.sbcs) ? courseDoc.sbcs : [];
                }
              }
            }

            // Fallback: Query Course collection directly if we couldn't get SBCs from populated data
            if (courseSbcs.length === 0 && course._department && course._courseNumber) {
              try {
                const { CourseModel } = await import("@/db/models");
                const courseDoc = await CourseModel.findOne({
                  department: course._department,
                  number: course._courseNumber,
                }).lean();
                if (courseDoc && courseDoc.sbcs) {
                  courseSbcs = Array.isArray(courseDoc.sbcs) ? courseDoc.sbcs : [];
                }
              } catch (err) {
                // If query fails, just skip this course for SBC matching
                console.error(`Failed to query course ${course._department} ${course._courseNumber}:`, err);
              }
            }

            const hasSbc = courseSbcs.includes(queryNode.sbc);
            if (!hasSbc) {
              continue;
            }
          }
          // Check exclusions
          if (queryNode.exclusions && queryNode.exclusions.length > 0) {
            const courseId = `${course._department} ${course._courseNumber}`;
            if (queryNode.exclusions.includes(courseId)) {
              continue;
            }
          }

          const courseId = `${course._department} ${course._courseNumber}`;
          const grade = course.gradeSymbol || "N/A";
          const credits = course.attemptedCredits || 0;
          const semester = formatSemesterDisplay(semesterIdValue || course._semester);

          // Only include courses with passing grades
          if (grade && grade !== "IP" && grade !== "R" && grade !== "W" && grade !== "N/A") {
            coursesUsed.push({
              courseId,
              courseName: courseId,
              grade,
              credits,
              semester,
            });
          }
        }
      }

      // Add waived courses that match the QUERY criteria
      if (academicRecord.degreeRequirementWaivers && Array.isArray(academicRecord.degreeRequirementWaivers)) {
        for (const waiver of academicRecord.degreeRequirementWaivers) {
          if (typeof waiver === "string" || !waiver.courseId) continue;

          // Parse courseId (e.g., "CSE 312" -> department: "CSE", number: 312)
          const parts = waiver.courseId.split(" ");
          if (parts.length !== 2) continue;

          const waiverDepartment = parts[0];
          const waiverNumber = parseInt(parts[1], 10);

          // Check if waiver matches query filters
          if (queryNode.department && waiverDepartment !== queryNode.department) {
            continue;
          }

          if (queryNode.minNumber && waiverNumber < queryNode.minNumber) {
            continue;
          }

          if (queryNode.maxNumber && waiverNumber > queryNode.maxNumber) {
            continue;
          }

          // Check exclusions
          if (queryNode.exclusions && queryNode.exclusions.includes(waiver.courseId)) {
            continue;
          }

          // Check SBC if specified - need to query the course
          if (queryNode.sbc) {
            try {
              const { CourseModel } = await import("@/db/models");
              const courseDoc = await CourseModel.findOne({
                department: waiverDepartment,
                number: waiverNumber,
              }).lean();

              if (!courseDoc || !courseDoc.sbcs || !courseDoc.sbcs.includes(queryNode.sbc)) {
                continue;
              }
            } catch (err) {
              console.error(`Failed to query course ${waiver.courseId} for SBC check:`, err);
              continue;
            }
          }

          // Add the waived course to coursesUsed
          coursesUsed.push({
            courseId: waiver.courseId,
            courseName: waiver.courseId,
            grade: waiver.grade || "Waived",
            credits: waiver.credits || 0,
            semester: "Waived",
          });
        }
      }

      // Populate coursesUsed for QUERY nodes to show which courses satisfy the requirement
      if (coursesUsed.length > 0) {
        result.coursesUsed = coursesUsed;
      }

      // Check if requirements are met
      let requirementsMet = coursesUsed.length > 0;

      // Check minCount if specified
      if (queryNode.minCount) {
        requirementsMet = coursesUsed.length >= queryNode.minCount;
      }

      // Check minCredits if specified
      if (queryNode.minCredits) {
        const totalCredits = coursesUsed.reduce((sum, c) => sum + (c.credits || 0), 0);
        requirementsMet = requirementsMet && totalCredits >= queryNode.minCredits;
      }

      result.satisfied = requirementsMet;

      // Update progress to show course count
      result.progress = {
        current: coursesUsed.length,
        required: queryNode.minCount || 1,
        unit: "courses",
      };
      break;
    }

    case "ATTRIBUTE": {
      // GPA or credit requirements
      const attrNode = requisite as AttributeNode;

      // Evaluate the attribute requirement
      switch (attrNode.attribute) {
        case "GPA":
          result.satisfied = compareValue(academicRecord.cumulativeGpa, attrNode.comparison, attrNode.value as number);
          // Add current vs required info to description
          result.description = `${result.description} (Current: ${academicRecord.cumulativeGpa?.toFixed(2) || "N/A"}, Required: ${attrNode.value})`;
          break;
        case "CREDITS":
          result.satisfied = compareValue(
            academicRecord.cumulativeEarnedCredits,
            attrNode.comparison,
            attrNode.value as number,
          );
          // Add progress tracking for credit requirements
          result.progress = {
            current: academicRecord.cumulativeEarnedCredits || 0,
            required: attrNode.value as number,
            unit: "credits",
          };
          result.description = `${result.description} (Current: ${academicRecord.cumulativeEarnedCredits || 0}, Required: ${attrNode.value})`;
          break;
        case "STANDING":
          result.satisfied = academicRecord.standing === attrNode.value;
          break;
        case "MAJOR":
          // Check if comparison is IN_COLLEGE (for LANG exemption)
          const comparisonStr = attrNode.comparison as string;
          if (comparisonStr === ComparisonOps.in_college || comparisonStr === "IN_COLLEGE") {
            // Value is an array of exempt colleges (e.g., ["CEAS"])
            const exemptColleges = Array.isArray(attrNode.value) ? attrNode.value : [attrNode.value];
            const programs = academicRecord.programs || [];
            // Check if all declared majors are in one of the exempt colleges
            const allMajorsExempt =
              programs.length > 0 &&
              programs.every((p) => {
                if (typeof p === "string") return false;
                // eslint-disable-next-line @typescript-eslint/no-explicit-any
                const prog = p as any;
                return prog.college && exemptColleges.includes(prog.college);
              });
            result.satisfied = allMajorsExempt;
            if (allMajorsExempt) {
              result.description = `${result.description} (Student is in exempt college)`;
            }
          } else {
            // Regular MAJOR check (match by name)
            result.satisfied = (academicRecord.programs || []).some((p) => {
              if (typeof p === "string") return false;
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              return (p as any).type === "MAJOR" && (p as any).name === attrNode.value;
            });
          }
          break;
      }

      break;
    }

    case "CONSTRAINT": {
      // CONSTRAINT nodes have a single child that must satisfy the constraint (e.g., min grade)
      // Recursively evaluate the child
      const constraintNode = requisite as { child?: Requisite; minGrade?: string };
      if (constraintNode.child) {
        const childResult = await evaluateRequisiteDetailed(constraintNode.child, academicRecord, waivers);
        result.children = [childResult];

        // Collect all courses from child tree for grade checking
        const collectCoursesFromTree = (node: RequisiteEvaluationResult): typeof result.coursesUsed => {
          const courses = node.coursesUsed || [];
          if (node.children) {
            for (const child of node.children) {
              courses.push(...(collectCoursesFromTree(child) || []));
            }
          }
          return courses;
        };

        const allCourses = collectCoursesFromTree(childResult);

        // If there's a minimum grade requirement, check that all courses meet it
        if (constraintNode.minGrade && allCourses && allCourses.length > 0) {
          const coursesNotMeetingGrade = allCourses.filter(
            (c) => !c.grade || !meetsMinimumGrade(c.grade, constraintNode.minGrade!),
          );

          const allCoursesPassMinGrade = coursesNotMeetingGrade.length === 0;

          // Only satisfied if child is satisfied AND all grades meet minimum
          result.satisfied = childResult.satisfied && allCoursesPassMinGrade;

          // Instead of wrapping, we flatten and add grade info to the child's description
          // Copy child's properties but add grade constraint info
          result.children = childResult.children;
          result.coursesUsed = allCourses;
          result.progress = childResult.progress;

          // Modify description to include grade requirement and status
          if (coursesNotMeetingGrade.length > 0) {
            result.description = `${childResult.description} [Min. Grade: ${constraintNode.minGrade}] ⚠️ ${coursesNotMeetingGrade.length} course(s) below minimum`;
          } else {
            result.description = `${childResult.description} [Min. Grade: ${constraintNode.minGrade}]`;
          }
        } else {
          // No grade requirement or no courses yet, just pass through child
          result.satisfied = childResult.satisfied;
          result.children = childResult.children;
          result.coursesUsed = childResult.coursesUsed;
          result.progress = childResult.progress;
          result.description = childResult.description;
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

        // Inherit satisfied status and progress from child
        result.satisfied = childResult.satisfied;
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

        // Invert the satisfied status
        result.satisfied = !childResult.satisfied;
      }
      break;
    }
  }

  return result;
}

/**
 * Generate human-readable description for a requisite node
 * Prefers custom description from YAML, falls back to auto-generated description
 */
function getRequisiteDescription(requisite: Requisite): string {
  // Check if there's a custom description in the requisite
  const customDescription = requisite.description;
  if (customDescription && typeof customDescription === "string" && customDescription.trim().length > 0) {
    return customDescription;
  }

  // Fall back to auto-generated descriptions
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
        const creditValue = attrNode.value || 120;
        return `Complete ${creditValue} total credits for graduation`;
      }
      if (attrNode.attribute === "STANDING") {
        return `Student standing: ${attrNode.value}`;
      }
      if (attrNode.attribute === "MAJOR") {
        return `Major requirement`;
      }
      // Fallback with safety check for undefined attribute
      return attrNode.attribute ? `${attrNode.attribute} requirement` : "Requirement";
    }

    case "QUERY": {
      const queryNode = requisite as QueryNode;

      // Build a detailed description based on the query parameters
      let desc = "";

      // Start with count requirement
      if (queryNode.minCount) {
        desc = `Complete ${queryNode.minCount} course${queryNode.minCount !== 1 ? "s" : ""}`;
      } else {
        desc = "Complete courses";
      }

      // Add department or SBC category
      if (queryNode.sbc) {
        desc += ` satisfying ${queryNode.sbc} requirement`;
      } else if (queryNode.department) {
        desc += ` from ${queryNode.department}`;
      }

      // Add course level range if specified
      if (queryNode.minNumber || queryNode.maxNumber) {
        if (queryNode.minNumber && queryNode.maxNumber) {
          desc += ` (level ${queryNode.minNumber}-${queryNode.maxNumber})`;
        } else if (queryNode.minNumber) {
          desc += ` (${queryNode.minNumber}+ level)`;
        } else if (queryNode.maxNumber) {
          desc += ` (up to ${queryNode.maxNumber} level)`;
        }
      }

      // Add credit requirement if specified
      if (queryNode.minCredits) {
        desc += ` totaling ${queryNode.minCredits}+ credits`;
      }

      return desc;
    }

    case "CONSTRAINT": {
      const constraintNode = requisite as { minGrade?: string; child?: Requisite };
      if (constraintNode.minGrade && constraintNode.child) {
        // Get the child's description and add the grade constraint
        const childDesc = getRequisiteDescription(constraintNode.child);
        return `${childDesc} (minimum grade: ${constraintNode.minGrade})`;
      } else if (constraintNode.minGrade) {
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

  // Build waiver map from degreeRequirementWaivers
  // Map courseId -> waiver object for checking if specific courses are waived
  const waivers: Record<string, boolean> = {};
  if (academicRecord.degreeRequirementWaivers && Array.isArray(academicRecord.degreeRequirementWaivers)) {
    for (const waiver of academicRecord.degreeRequirementWaivers) {
      if (typeof waiver !== "string" && waiver.courseId) {
        waivers[waiver.courseId] = true;
      }
    }
  }

  // Evaluate both declared and planned programs
  const declaredPrograms = academicRecord.programs || [];
  const plannedPrograms = academicRecord.plannedPrograms || [];
  const statuses: ProgramStatus[] = [];

  // Process declared programs
  for (const prog of declaredPrograms) {
    if (typeof prog === "string") continue;

    const programStatus: ProgramStatus = {
      program: {
        _id: prog._id?.toString() || "",
        name: prog.name,
        code: prog.programCode || "",
        type: prog.type,
        degree: prog.degree,
        isPlanned: false,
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

  // Process planned programs
  for (const prog of plannedPrograms) {
    if (typeof prog === "string") continue;

    const programStatus: ProgramStatus = {
      program: {
        _id: prog._id?.toString() || "",
        name: prog.name,
        code: prog.programCode || "",
        type: prog.type,
        degree: prog.degree,
        isPlanned: true,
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

  // Add university-wide graduation requirements
  try {
    const universityReqs = await UniversityRequirementModel.find().lean();

    for (const req of universityReqs) {
      let programName = "University Requirements";
      let programCode = "UNIV";

      if (req.type === "CREDITS_TOTAL") {
        programName = "Total Credits Requirement";
        programCode = "CREDITS";
      } else if (req.type === "SBC") {
        programName = "SBC Requirements";
        programCode = "SBC";
      }

      const programStatus: ProgramStatus = {
        program: {
          _id: req._id?.toString() || "",
          name: programName,
          code: programCode,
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

      if (req.requisite) {
        const degreeResult = await evaluateRequisiteDetailed(req.requisite as Requisite, academicRecord, waivers);
        const percentComplete = calculateCompletionPercentage(degreeResult);
        programStatus.degreeStatus = {
          satisfied: degreeResult.satisfied,
          percentComplete,
          details: degreeResult,
        };
      }

      statuses.push(programStatus);
    }
  } catch (error) {
    console.error("Error loading university requirements:", error);
  }

  return statuses;
}
