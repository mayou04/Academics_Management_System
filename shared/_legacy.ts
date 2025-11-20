// Everything in this file is legacy and should be transferred or replaced elsewhere.
// Make sure you read the comments

/**
 * @deprecated
 *
 * Comparison operators for attribute requirements
 * */
export enum ComparisonOps {
  gte = ">=",
  lte = "<=",
  eq = "==",
  in_college = "IN_COLLEGE",
}

/**
 * @deprecated Use `import { SemesterTerm } from "@shared/semesterTerm"` instead
 *
 * Represents the academic terms within a calendar year
 * */
export enum Term {
  FALL = "Fall",
  SPRING = "Spring",
  SUMMER_I = "Summer I",
  SUMMER_II = "Summer II",
  WINTER = "Winter",
}
