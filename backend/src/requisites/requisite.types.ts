import { ComparisonOps } from "@/types/enums";

/**
 * A discriminated union representing any possible node in a requirement Abstract Syntax Tree (AST).
 */
export type Requisite =
  | AndOrNode
  | NotNode
  | CourseNode
  | MinimumOfNode
  | QueryNode
  | AttributeNode
  | ContextNode
  | ConstraintNode;

/**
 * Represents a logical AND or OR operation that combines multiple child requirements.
 */
export interface AndOrNode {
  /** The logical operator to apply to the children. */
  type: "AND" | "OR";
  /** An array of child Requisite nodes that this operator applies to. */
  children: Requisite[];
}

/**
 * Represents a logical NOT operation that inverts the result of its child requirement.
 */
export interface NotNode {
  /** The logical operator. */
  type: "NOT";
  /** The single child Requisite node to be negated. */
  child: Requisite;
}

/**
 * Represents a requirement for a specific, single course.
 */
export interface CourseNode {
  type: "COURSE";
  courseId: string;
  credits?: number | [number, number];
  // is_corequisite: boolean; // defaults to false
  // is_prerequisite: boolean; // defaults to trues
}

/**
 * Represents a "Take X of the following..." rule.
 */
export interface MinimumOfNode {
  type: "MINIMUM_OF";
  count: number;
  children: Requisite[];
}

/**
 * Represents a dynamic search for courses that match a set of criteria.
 */
export interface QueryNode {
  type: "QUERY";
  minCount?: number;
  minCredits?: number;
  department?: string;
  sbc?: string;
  minNumber?: number;
  maxNumber?: number;
  exclusions?: string[];
}

/**
 * Represents a check against a student's overall academic record.
 */
export interface AttributeNode {
  type: "ATTRIBUTE";
  attribute: "GPA" | "CREDITS" | "MAJOR" | "STANDING";
  value: number | string;
  comparison: ComparisonOps;
}

/**
 * Provides context for how a requirement should be evaluated (prerequisite vs. corequisite).
 */
export interface ContextNode {
  type: "CONTEXT";
  context: "PREREQUISITE" | "COREQUISITE";
  child: Requisite;
}

// export interface CorequisiteNode {
//   type: "COREQUISITE";
//   child: Requisite;
// }

/**
 * Applies a constraint, such as a minimum grade, to all course nodes within its child.
 */
export interface ConstraintNode {
  type: "CONSTRAINT";
  minGrade: string;
  child: Requisite;
}

//#region Other

export interface ValidationResult {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  successfulCourses: string[];
}
