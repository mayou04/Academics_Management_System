import type {
  AndNode,
  OrNode,
  CourseNode,
  ConstraintNode,
  AttributeNode,
  MinimumOfNode,
  QueryNode,
  Requisite,
} from "@app-types";
import { ComparisonOps } from "@shared/_legacy";

/**
 * ========== DEEP FLATTEN UTILITY ==========
 * Nearley often produces deeply nested arrays like [[[["CSE 373"]]]]
 * This function recursively flattens them and removes null/undefined values.
 */
export function deepFlatten(item: unknown): unknown {
  if (!item) return null;
  if (Array.isArray(item)) {
    const flattened = item.map(deepFlatten).filter(Boolean);
    return flattened.length === 1 ? flattened[0] : flattened;
  }
  return item;
}

/**
 * ========== LOGICAL NODE CREATOR ==========
 * Creates AND/OR nodes that conform to AndOrNodeSchema in Mongoose.
 */
export function createLogicalNode(type: "AND" | "OR", children: Requisite[]): Requisite {
  const flattened = deepFlatten(children);
  const childArray = Array.isArray(flattened) ? flattened : [flattened];
  const filtered = childArray.filter(Boolean);

  if (filtered.length === 1) {
    return filtered[0];
  }

  return {
    type,
    children: filtered, // Remove nulls and undefined
  } as AndNode | OrNode;
}

/**
 * ========== COURSE NODE CREATOR ==========
 * Creates course nodes that conform to CourseNodeSchema in Mongoose.
 */
export function createCourseNode(
  token: string | { text?: string; value?: string },
  isCorequisite = false,
  isPrequisite = true,
): CourseNode {
  const courseCode = typeof token === "string" ? token : token.text || token.value || "";
  return {
    type: "COURSE",
    courseId: courseCode,
    isCorequisite,
    isPrequisite,
    // credits can be set later if needed, defaults to undefined
  };
}

/**
 * ========== CONSTRAINT NODE CREATOR ==========
 * Creates constraint nodes for grade requirements (like "C or higher in CSE 373").
 */
export function createConstraintNode(grade: string, child: Requisite): ConstraintNode {
  const cleanChild = deepFlatten(child);

  return {
    type: "CONSTRAINT",
    minGrade: grade,
    child: cleanChild,
  } as ConstraintNode;
}

/**
 * ========== ATTRIBUTE NODE CREATOR ==========
 * Creates attribute nodes for major/standing requirements (like "CSE major", "U2 standing").
 */
export function createAttributeNode(
  attributeType: "MAJOR" | "STANDING" | "GPA" | "CREDITS",
  value: string | number,
  comparison?: ComparisonOps,
): AttributeNode {
  return {
    type: "ATTRIBUTE",
    attribute: attributeType,
    value: value,
    comparison: comparison || ComparisonOps.eq, // ComparisonOps.eq from schema
  };
}

/**
 * ========== MINIMUM OF NODE CREATOR ==========
 * Creates minimum-of nodes for quantified requirements like "one of the following: CSE 373, CSE 417".
 */
export function createMinimumOfNode(count: number, children: Requisite[]): MinimumOfNode {
  return {
    type: "MINIMUM_OF",
    count,
    children: children.filter(Boolean),
  };
}

/**
 * ========== QUERY NODE CREATOR ==========
 * Creates query nodes for department-based requirements like "two PSY courses".
 */
export function createQueryNode(options: Partial<QueryNode>): QueryNode {
  return {
    type: "QUERY",
    ...options,
  } as QueryNode;
}

/**
 * ========== MAIN PARSING FUNCTION ==========
 * This is the core function that transforms Nearley's raw parse results into clean ASTs.
 */
export function parsePrerequisiteWithNotes(parseResult: unknown): {
  ast: Requisite | null;
  unknownPhrases: string[];
} {
  // Array to collect all unknown phrases as we traverse the tree
  const unknownPhrases: string[] = [];

  /**
   * ========== RECURSIVE NODE PROCESSOR ==========
   * This inner function does the actual tree traversal and node processing.
   */
  function processNode(node: unknown): Requisite | null {
    if (!node) return null;

    // STEP 1: Flatten nested arrays that Nearley often produces
    const result = deepFlatten(node);

    // STEP 2: Handle arrays (multiple items at same level)
    if (Array.isArray(result)) {
      if (result.length === 1) {
        // Single item - unwrap and process it
        return processNode(result[0]);
      }
      // Multiple items at root level - treat as implicit AND
      const children: Requisite[] = [];
      for (const item of result) {
        const processed = processNode(item);
        if (processed) children.push(processed);
      }
      return children.length > 0 ? createLogicalNode("AND", children) : null;
    }

    // STEP 3: Handle structured objects (things with a 'type' field)
    if (typeof result === "object" && result !== null && "type" in result) {
      const parsedResult = result as {
        type: string;
        children?: Requisite[];
        child?: Requisite;
        [key: string]: unknown;
      };
      switch (parsedResult.type) {
        case "AND":
        case "OR":
          // Logical operations - process all children recursively
          const children = Array.isArray(parsedResult.children) ? parsedResult.children : [parsedResult.children];
          const processedChildren = children.map(processNode).filter(Boolean) as Requisite[];

          // --- POST-PROCESSING FOR "COURSE OR NUMBER" PATTERN ---
          // If we have an OR node, check if any child is a "Number-only Course" (e.g. "326")
          // and try to back-fill the department from a previous sibling.
          if (parsedResult.type === "OR" && processedChildren.length > 1) {
            for (let i = 1; i < processedChildren.length; i++) {
              const current = processedChildren[i];
              const prev = processedChildren[i - 1];

              // Check if current is a CourseNode with only a number (e.g. "326")
              if (current.type === "COURSE" && /^\d+$/.test(current.courseId)) {
                // Try to find department in previous sibling
                let dept = null;
                if (prev.type === "COURSE") {
                  dept = prev.courseId.split(" ")[0];
                } else if (prev.type === "CONSTRAINT" && prev.child && prev.child.type === "COURSE") {
                  dept = prev.child.courseId.split(" ")[0];
                }

                if (dept) {
                  current.courseId = `${dept} ${current.courseId}`;
                }
              }
            }
          }

          return processedChildren.length > 0
            ? createLogicalNode(parsedResult.type as "AND" | "OR", processedChildren)
            : null;

        case "COURSE":
          // Course reference - already a proper course node from grammar
          return parsedResult as CourseNode;

        case "CONSTRAINT":
          // Grade constraint - process the child and wrap it
          const constrainedChild = processNode(parsedResult.child);
          return constrainedChild ? createConstraintNode(parsedResult.minGrade as string, constrainedChild) : null;

        case "ATTRIBUTE":
          // Attribute requirement (major, standing, etc.) - already properly formed
          return parsedResult as AttributeNode;

        case "MINIMUM_OF":
          // Minimum of requirement - already properly formed
          // Need to remove all or and nodes from children in minimum_of
          // TODO: It may be the case where the minimum_of is for a wrapper of a combination of nodes like AND
          let newChildren: Requisite[] = parsedResult.children || [];
          let hasChanged = true;
          while (hasChanged) {
            hasChanged = false;
            let tempChildren: Requisite[] = [];
            for (const child of newChildren) {
              if (child.type === "OR") {
                if (child.children) {
                  tempChildren.push(...child.children);
                  hasChanged = true;
                }
              } else {
                tempChildren.push(child);
              }
            }
            newChildren = tempChildren;
          }
          parsedResult.children = newChildren;
          return parsedResult as MinimumOfNode;

        case "QUERY":
          // Query requirement - already properly formed
          return parsedResult as QueryNode;

        case "UNKNOWN":
          // Unknown phrase - DON'T create a node, just collect the text
          const unknownText =
            (parsedResult.text as string) ||
            (parsedResult.value as string) ||
            (parsedResult.note as string) ||
            "unrecognized text";
          unknownPhrases.push(unknownText);
          return null; // Important: return null so this doesn't become a node

        default:
          // Any other type we don't recognize - add to unknown phrases
          const unrecognizedText =
            (parsedResult.text as string) || (parsedResult.value as string) || JSON.stringify(parsedResult);
          unknownPhrases.push(`Unrecognized structure: ${unrecognizedText}`);
          return null;
      }
    }

    // STEP 4: Handle primitive values (strings, numbers, etc.)
    if (typeof result === "string") {
      // Check if it looks like a course code (e.g., "CSE 373", "MATH 126")
      if (/^[A-Z]{2,4}\s*\d{3}[A-Z]?$/.test(result.trim())) {
        return createCourseNode(result);
      } else {
        // Otherwise, it's probably an unknown phrase like "permission of instructor"
        unknownPhrases.push(result);
        return null;
      }
    }

    // STEP 5: Anything else we don't understand gets added to unknown phrases
    unknownPhrases.push(`Unparseable content: ${JSON.stringify(result)}`);
    return null;
  }

  // Process the root node and return both AST and unknown phrases
  const ast = processNode(parseResult);
  return { ast, unknownPhrases };
}

/**
 * ========== CONSTRAINT SCORE CALCULATOR ==========
 * Heuristic: Prefer parses where constraints cover more courses.
 * E.g. "C or higher in A or B" -> CONSTRAINT(OR(A, B)) [Score 2]
 *      vs OR(CONSTRAINT(A), B) [Score 1]
 */
function calculateConstraintScore(node: any): number {
  if (!node) return 0;
  let score = 0;

  if (node.type === "CONSTRAINT") {
    score += countCourses(node.child);
  }

  if (node.children && Array.isArray(node.children)) {
    node.children.forEach((c: any) => (score += calculateConstraintScore(c)));
  } else if (node.child) {
    score += calculateConstraintScore(node.child);
  }

  return score;
}

function countCourses(node: any): number {
  if (!node) return 0;
  if (node.type === "COURSE") return 1;

  let count = 0;
  if (node.children && Array.isArray(node.children)) {
    node.children.forEach((c: any) => (count += countCourses(c)));
  } else if (node.child) {
    count += countCourses(node.child);
  }
  return count;
}

/**
 * ========== BEST PARSE SELECTOR ==========
 * When Nearley returns ambiguous results, this function picks the best one.
 * Criteria:
 * 1. Fewest unknown phrases
 * 2. Valid AST (not null)
 * 3. Highest Constraint Score (heuristic for "C or higher in A or B")
 * 4. Most complex AST (heuristic: JSON string length)
 */
export function selectBestParseResult(results: unknown[]): {
  ast: Requisite | null;
  unknownPhrases: string[];
} {
  if (!results || results.length === 0) {
    return { ast: null, unknownPhrases: [] };
  }

  const candidates = results.map(parsePrerequisiteWithNotes);

  candidates.sort((a, b) => {
    // 1. Fewest unknown phrases
    if (a.unknownPhrases.length !== b.unknownPhrases.length) {
      return a.unknownPhrases.length - b.unknownPhrases.length;
    }

    // 2. Prefer ASTs that are not null
    if (a.ast && !b.ast) return -1;
    if (!a.ast && b.ast) return 1;

    // 3. Prefer higher Constraint Score
    const scoreA = calculateConstraintScore(a.ast);
    const scoreB = calculateConstraintScore(b.ast);
    if (scoreA !== scoreB) {
      return scoreB - scoreA;
    }

    // 4. Prefer larger ASTs (more structure)
    const lenA = a.ast ? JSON.stringify(a.ast).length : 0;
    const lenB = b.ast ? JSON.stringify(b.ast).length : 0;
    return lenB - lenA;
  });

  return candidates[0];
}
