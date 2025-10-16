// Service to parse prerequisite strings into Mongoose-compatible AST nodes
// Usage example for the prerequisite parser

import nearley from "nearley";
import grammar from "./prereq";
// @ts-expect-error - CJS module without type definitions
import { parsePrerequisiteWithNotes } from "./prereq-postprocess.cjs";

const { Parser, Grammar } = nearley;

// Type for course data input
interface CourseData {
  code?: string;
  prerequisites?: string;
  [key: string]: unknown;
}

// Type for parse result with notes
interface ParseResult {
  ast: Record<string, unknown> | null;
  unknownPhrases: string[];
}

/**
 * Selects the best parse result when there are multiple ambiguous parses
 * Prioritizes interpretations where grade constraints apply to all courses
 */
function selectBestParseResult(
  results: Record<string, unknown>[],
  prerequisiteString: string,
): Record<string, unknown> {
  // Check if this looks like a grade requirement with multiple courses
  const hasGradePattern =
    /\b[A-DF][\s+]or\s+higher\s*[:]\s*\w+.*\s+or\s+\w+/i.test(prerequisiteString) ||
    /\b[A-DF][\s+]or\s+higher\s+in\s+\w+.*\s+or\s+\w+/i.test(prerequisiteString);

  if (!hasGradePattern) {
    return results[0]; // Default to first result if not a grade requirement
  }

  // For grade requirements, prefer the result where more courses have grade constraints
  let bestResult = results[0];
  let maxConstraints = countGradeConstraints(results[0]);

  for (let i = 1; i < results.length; i++) {
    const constraintCount = countGradeConstraints(results[i]);
    if (constraintCount > maxConstraints) {
      maxConstraints = constraintCount;
      bestResult = results[i];
    }
  }

  return bestResult;
}

/**
 * Recursively counts the number of CONSTRAINT nodes in an AST
 */
function countGradeConstraints(node: Record<string, unknown>): number {
  if (!node || typeof node !== "object") return 0;

  let count = 0;

  if (node.type === "CONSTRAINT") {
    count = 1;
  }

  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      count += countGradeConstraints(child as Record<string, unknown>);
    }
  }

  if (node.child) {
    count += countGradeConstraints(node.child as Record<string, unknown>);
  }

  return count;
}

/**
 * Parses a prerequisite string into a Mongoose-compatible AST node with unknown phrases
 * @param prerequisiteString - The raw prerequisite text from course data
 * @returns Object with parsed AST node and array of unknown phrases
 * @throws Error if parsing fails
 */
export function parsePrerequisite(prerequisiteString: string): ParseResult {
  if (!prerequisiteString || prerequisiteString.trim() === "") {
    return { ast: null, unknownPhrases: [] };
  }

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(prerequisiteString.trim());

    if (parser.results.length === 0) {
      throw new Error(`Failed to parse prerequisite: "${prerequisiteString}"`);
    }

    if (parser.results.length > 1) {
      console.warn(`Ambiguous grammar detected for: "${prerequisiteString}". Selecting best result.`);

      // For grade requirements with OR, prefer the interpretation where
      // the grade constraint applies to all courses
      const bestResult = selectBestParseResult(parser.results, prerequisiteString);
      const result = parsePrerequisiteWithNotes(bestResult);

      // Add unknown phrases to the AST root if we have an AST
      if (result.ast) {
        (result.ast as Record<string, unknown>).unknownPhrases = result.unknownPhrases;
      }

      return result;
    }

    // Use the new function that collects unknown phrases
    const result = parsePrerequisiteWithNotes(parser.results[0]);

    // Add unknown phrases to the AST root if we have an AST
    if (result.ast && result.unknownPhrases.length > 0) {
      result.ast.notes = result.unknownPhrases;
    }

    return result;
  } catch (error) {
    throw new Error(`Failed to parse prerequisite "${prerequisiteString}": ${(error as Error).message}`);
  }
}

/**
 * Parses multiple prerequisite strings
 * @param prerequisites - Array of prerequisite strings
 * @returns Array of parsed results with AST nodes and unknown phrases
 */
export function parsePrerequisites(prerequisites: string[]): ParseResult[] {
  return prerequisites.map((prereq) => {
    try {
      return parsePrerequisite(prereq);
    } catch (error) {
      console.error(`Error parsing prerequisite "${prereq}":`, (error as Error).message);
      return { ast: null, unknownPhrases: [`Parse error: ${(error as Error).message}`] };
    }
  });
}

/**
 * Example usage function showing how to integrate with course data
 */
export function processCoursePrerequisites(courseData: CourseData) {
  if (!courseData.prerequisites) {
    return courseData;
  }

  try {
    const parseResult = parsePrerequisite(courseData.prerequisites);

    return {
      ...courseData,
      prerequisiteAST: parseResult.ast,
      prerequisiteNotes: parseResult.unknownPhrases, // Unknown phrases for manual review
      // Keep original string for reference
      prerequisitesRaw: courseData.prerequisites,
    };
  } catch (error) {
    console.error(`Failed to parse prerequisites for course ${courseData.code}:`, error);
    return {
      ...courseData,
      prerequisiteAST: null,
      prerequisiteNotes: [`Parse error: ${(error as Error).message}`],
      prerequisitesRaw: courseData.prerequisites,
    };
  }
}

// End of file
