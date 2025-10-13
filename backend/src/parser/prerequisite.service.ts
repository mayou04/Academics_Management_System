// Service to parse prerequisite strings into Mongoose-compatible AST nodes
// Usage example for the prerequisite parser

import nearley from "nearley";
// @ts-expect-error - CJS module without type definitions
import grammar from "../parser/prereq.cjs";

const { Parser, Grammar } = nearley;

// Type for course data input
interface CourseData {
  code?: string;
  prerequisites?: string;
  [key: string]: unknown;
}

/**
 * Parses a prerequisite string into a Mongoose-compatible AST node
 * @param prerequisiteString - The raw prerequisite text from course data
 * @returns Parsed AST node that conforms to RequisiteSchema
 * @throws Error if parsing fails
 */
export function parsePrerequisite(prerequisiteString: string) {
  if (!prerequisiteString || prerequisiteString.trim() === '') {
    return null;
  }

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(prerequisiteString.trim());

    if (parser.results.length === 0) {
      throw new Error(`Failed to parse prerequisite: "${prerequisiteString}"`);
    }

    if (parser.results.length > 1) {
      console.warn(`Ambiguous grammar detected for: "${prerequisiteString}". Using first result.`);
    }

    const ast = parser.results[0];
    
    // Validate the result against the schema (optional, for development)
    // You could uncomment this in development to catch schema mismatches
    // validateAgainstSchema(ast);

    return ast;
  } catch (error) {
        throw new Error(`Failed to parse prerequisite "${prerequisiteString}": ${(error as Error).message}`);
  }
}

/**
 * Parses multiple prerequisite strings
 * @param prerequisites - Array of prerequisite strings
 * @returns Array of parsed AST nodes
 */
export function parsePrerequisites(prerequisites: string[]) {
  return prerequisites
    .map(prereq => {
      try {
        return parsePrerequisite(prereq);
      } catch (error) {
        console.error(`Error parsing prerequisite "${prereq}":`, (error as Error).message);
        return null;
      }
    })
    .filter(Boolean);
}

/**
 * Example usage function showing how to integrate with course data
 */
export function processCoursePrerequisites(courseData: CourseData) {
  if (!courseData.prerequisites) {
    return courseData;
  }

  try {
    const parsedPrereqs = parsePrerequisite(courseData.prerequisites);
    
    return {
      ...courseData,
      prerequisiteAST: parsedPrereqs,
      // Keep original string for reference
      prerequisitesRaw: courseData.prerequisites,
    };
  } catch (error) {
    console.error(`Failed to parse prerequisites for course ${courseData.code}:`, error);
    return {
      ...courseData,
      prerequisiteAST: null,
      prerequisitesRaw: courseData.prerequisites,
      parseError: (error as Error).message,
    };
  }
}

// Optional validation function for development
/* eslint-disable @typescript-eslint/no-unused-vars */
function validateAgainstSchema(ast: unknown) {
  // This would validate the AST against your Mongoose schema
  // Implementation depends on how you want to handle validation
  // For now, just basic type checking
  if (!ast || typeof ast !== 'object') {
    throw new Error('AST must be an object');
  }
  
  const node = ast as Record<string, unknown>;
  if (!node.type || typeof node.type !== 'string') {
    throw new Error('AST must have a type field');
  }

  // Add more validation as needed
}
/* eslint-enable @typescript-eslint/no-unused-vars */