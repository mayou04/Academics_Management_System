import type { Requisite } from "@app-types";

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
    type?: string;
    degree?: string;
    isPlanned?: boolean; // Whether this is a planned (not yet declared) program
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

/** Waiver for a course requirement */
export interface CourseWaiver {
  _id: string;
  type: string;
  description: string;
  grantedByUser?: number;
  grantedAt: Date;
  note?: string;
  courseId?: string;
  credits?: number;
  grade?: string;
}
