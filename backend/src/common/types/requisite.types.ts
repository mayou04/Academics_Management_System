/**
 * A discriminated union representing any possible node in a requisite Abstract Syntax Tree (AST).
 * Each node has a 'type' property that allows TypeScript to infer the specific shape of the node.
 */
export type Requisite =
  | LogicalNode
  | CourseNode
  | MinimumOfNode
  | QueryNode
  | AttributeNode
  | ContextNode;

// A discriminated union is used instead of inheritance since it provides better type safety and
// automatic type narrowing

/**
 * Represents a logical operation that combines one or more child requirements.
 * This is a container node that forms the branching logic of the tree.
 */
export interface LogicalNode {
  /** The logical operator to apply to the children. */
  type: "AND" | "OR" | "NOT";

  /** An array of child Requisite nodes that this operator applies to. */
  children: Requisite[];
}

/**
 * Represents a requirement for a specific, single course. This is a "leaf" node.
 * @example { type: "COURSE", courseId: "CSE214", minGrade: "C" }
 */
export interface CourseNode {
  type: "COURSE";

  /** The unique identifier for the course, e.g., "CSE310". */
  courseId: string;

  /** An optional minimum grade required for this course to satisfy the requirement. */
  minGrade?: string;

  /**
   * Optional field for variable credit courses. Can specify the exact credits
   * taken or a valid range the course must be taken for.
   */
  credits?: number | [number, number];
}

/**
 * Represents a rule where a student must satisfy a certain number of requirements from a given list.
 * This is used for "Take X of the following..." rules.
 * @example // "Take 2 of the following 3 courses"
 * { type: "MINIMUM_OF", count: 2, children: [CourseNode1, CourseNode2, CourseNode3] }
 */
export interface MinimumOfNode {
  type: "MINIMUM_OF";

  /** The minimum number of child requirements that must be met. */
  count: number;

  /** The list of Requisite nodes to choose from. */
  children: Requisite[];
}

/**
 * Represents a dynamic search for courses that match a set of criteria.
 * This is used for rules like "any 300-level CSE course".
 */
export interface QueryNode {
  type: "QUERY";

  /** The minimum number of courses that must be found by this query. */
  minCount?: number;

  /** The minimum number of credits that must be found by this query. */
  minCredits?: number;

  /** The department to filter by, e.g., "AMS". */
  department?: string;

  /** The SBC to filter by, e.g., "TECH". */
  sbc?: string;

  /** The minimum course number, e.g., 300 for ">= 300". */
  minNumber?: number;

  /** The maximum course number, e.g., 399 for "<= 399". */
  maxNumber?: number;

  /** A list of specific course IDs to exclude from the query results. */
  exclusions?: string[];
}

/**
 * Represents a check against a student's overall academic record, rather than their course history.
 * @example // "Cumulative GPA must be at least 3.0"
 * { type: "ATTRIBUTE", attribute: "GPA", comparison: "gte", value: 3.0 }
 */
export interface AttributeNode {
  type: "ATTRIBUTE";

  /** The specific student record attribute to check. */
  attribute: "GPA" | "CREDITS" | "MAJOR" | "STANDING";

  /** The value to compare the student's attribute against. */
  value: number | string;

  /** The comparison operator to use. */
  comparison: "gte" | "lte" | "eq"; // greater than or equal, less than or equal, equal
}

/**
 * Provides context for how a requirement should be evaluated.
 */
export interface ContextNode {
  type: "CONTEXT";

  /** The context for evaluation. */
  context: "PREREQUISITE" | "COREQUISITE";

  /** The child Requisite node that this context applies to. */
  child: Requisite;
}

/**
 * Applies a constraint, such as a minimum grade, to all course nodes within its child.
 * @example { type: "CONSTRAINT", minGrade: "C", child: { ... } }
 */
export interface ConstraintNode {
  type: "CONSTRAINT";

  /** The minimum grade required for all courses evaluated within the child node. */
  minGrade: string;

  /** The child Requisite node that this constraint applies to. */
  child: Requisite;
}