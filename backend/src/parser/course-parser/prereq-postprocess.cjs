// This file contains the post-processing functions for our Nearley grammar.
//
// ========== WHY THIS FILE EXISTS ==========
// Nearley parser generators work in two phases:
// 1. PARSING: The grammar (.ne file) matches patterns and creates raw parse trees
// 2. POST-PROCESSING: These functions clean up and transform that raw output into our desired AST
//
// The reason we need post-processing is that Nearley produces nested arrays, nulls,
// and raw tokens that need to be converted into clean Mongoose-compatible objects.
//
// ========== BUBBLE-UP STRATEGY ==========
// Instead of creating UNKNOWN nodes in the AST (which clutters the logical structure),
// we collect unknown phrases into an array that bubbles up to the root level.
// This gives us:
// - Clean AST with only logical/semantic nodes (AND, OR, COURSE, etc.)
// - Separate collection of things that need manual review
// - Better debugging since you can see exactly what couldn't be parsed
//
// CommonJS version for compatibility with nearleyc output.

/**
 * ========== DEEP FLATTEN UTILITY ==========
 * Nearley often produces deeply nested arrays like [[[["CSE 373"]]]]
 * This function recursively flattens them and removes null/undefined values.
 *
 * WHY WE NEED THIS:
 * - Grammar rules can create multiple levels of nesting
 * - Some rules produce null when they match optional elements
 * - We want clean, flat structures for our AST nodes
 *
 * @param {*} item - Item to flatten (could be array, object, or primitive)
 * @returns {*} - Flattened version with nulls removed
 */
function deepFlatten(item) {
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
 *
 * WHY THIS EXISTS:
 * - The grammar creates raw logical operations like {type: "AND", children: [...]}
 * - We need to ensure the children array is properly flattened and cleaned
 * - Mongoose expects a specific structure with no null children
 *
 * DEBUGGING TIPS:
 * - If you see empty children arrays, check your grammar rules for null productions
 * - If children contain nested arrays, the deepFlatten call should fix it
 *
 * @param {string} type - Either 'AND' or 'OR'
 * @param {Array} children - Array of child nodes (may contain nulls or nested arrays)
 * @returns {Object} - Clean AND/OR node for Mongoose
 */
function createLogicalNode(type, children) {
  const flattened = deepFlatten(children);
  const childArray = Array.isArray(flattened) ? flattened : [flattened];

  return {
    type,
    children: childArray.filter(Boolean), // Remove nulls and undefined
  };
}

/**
 * ========== COURSE NODE CREATOR ==========
 * Creates course nodes that conform to CourseNodeSchema in Mongoose.
 *
 * WHY THIS EXISTS:
 * - Grammar matches course codes like "CSE 373" and creates tokens
 * - Tokens have different properties (text, value) depending on how they were matched
 * - We need to extract the actual course code string consistently
 *
 * DEBUGGING TIPS:
 * - If courseId is undefined, check token structure - might be nested in .text or .value
 * - Course codes should match pattern like "CSE 373", "MATH 126", etc.
 *
 * @param {Object|string} token - The course code token from the lexer (or raw string)
 * @returns {Object} - Clean COURSE node for Mongoose
 */
function createCourseNode(token) {
  const courseCode = token.text || token.value || token;
  return {
    type: "COURSE",
    courseId: courseCode,
    // credits can be set later if needed, defaults to undefined
  };
}

/**
 * ========== CONSTRAINT NODE CREATOR ==========
 * Creates constraint nodes for grade requirements (like "C or higher in CSE 373").
 *
 * WHY THIS EXISTS:
 * - Some prerequisites specify minimum grades: "B or higher in MATH 126"
 * - We need to wrap the course/logic with a grade constraint
 * - Conforms to ConstraintNodeSchema in Mongoose
 *
 * DEBUGGING TIPS:
 * - If child is null, the constrained item couldn't be parsed
 * - Grade should be a letter like 'A', 'B', 'C', 'D'
 *
 * @param {string} grade - The minimum grade (e.g., 'C', 'B+')
 * @param {Object} child - The child node this constraint applies to
 * @returns {Object} - Clean CONSTRAINT node for Mongoose
 */
function createConstraintNode(grade, child) {
  const cleanChild = deepFlatten(child);

  return {
    type: "CONSTRAINT",
    minGrade: grade,
    child: cleanChild,
  };
}

/**
 * ========== ATTRIBUTE NODE CREATOR ==========
 * Creates attribute nodes for major/standing requirements (like "CSE major", "U2 standing").
 *
 * WHY THIS EXISTS:
 * - Prerequisites may require specific majors: "CSE or ISE major"
 * - Prerequisites may require academic standing: "U3 or U4 standing"
 * - Conforms to AttributeNodeSchema in Mongoose
 *
 * @param {string} attributeType - "MAJOR" or "STANDING"
 * @param {string|Array} value - The required value(s) (e.g., "CSE", ["CSE", "ISE"], "U2", ["U3", "U4"])
 * @returns {Object} - Clean ATTRIBUTE node for Mongoose
 */
function createAttributeNode(attributeType, value, comparison) {
  return {
    type: "ATTRIBUTE",
    attribute: attributeType,
    value: value,
    comparison: comparison || "==", // ComparisonOps.eq from schema
  };
}

/**
 * ========== MINIMUM OF NODE CREATOR ==========
 * Creates minimum-of nodes for quantified requirements like "one of the following: CSE 373, CSE 417".
 *
 * @param {number} count - Number of items required
 * @param {Array} children - Array of child nodes to choose from
 * @returns {Object} - Clean MINIMUM_OF node for Mongoose
 */
function createMinimumOfNode(count, children) {
  return {
    type: "MINIMUM_OF",
    count,
    children: children.filter(Boolean),
  };
}

/**
 * ========== QUERY NODE CREATOR ==========
 * Creates query nodes for department-based requirements like "two PSY courses".
 *
 * @param {Object} options - Configuration options for the query
 * @returns {Object} - Clean QUERY node for Mongoose
 */
function createQueryNode(options) {
  return {
    type: "QUERY",
    ...options,
  };
}

/**
 * ========== MAIN PARSING FUNCTION ==========
 * This is the core function that transforms Nearley's raw parse results into clean ASTs.
 *
 * ========== HOW THE BUBBLE-UP STRATEGY WORKS ==========
 * 1. We traverse the entire parse tree recursively
 * 2. When we find something we can parse (like "CSE 373"), we create proper AST nodes
 * 3. When we find something we CAN'T parse (like "permission of instructor"),
 *    we DON'T create a node - instead we add it to the unknownPhrases array
 * 4. At the end, we return both the clean AST AND the list of unknown phrases
 *
 * ========== WHY THIS IS BETTER THAN UNKNOWN NODES ==========
 * - AST stays clean and semantic (only AND, OR, COURSE, CONSTRAINT nodes)
 * - Unknown phrases are collected separately for manual review
 * - Easier to process programmatically (no fake nodes to filter out)
 * - Better debugging (you can see exactly what couldn't be parsed)
 *
 * @param {*} parseResult - The raw result from Nearley parser
 * @returns {Object} - { ast: Object|null, unknownPhrases: Array<string> }
 */
function parsePrerequisiteWithNotes(parseResult) {
  // Array to collect all unknown phrases as we traverse the tree
  const unknownPhrases = [];

  /**
   * ========== RECURSIVE NODE PROCESSOR ==========
   * This inner function does the actual tree traversal and node processing.
   * It's recursive because prerequisite trees can be arbitrarily nested.
   *
   * PROCESSING STRATEGY:
   * 1. Flatten arrays (Nearley loves nested arrays)
   * 2. Check if it's a structured object with a 'type' field
   * 3. Handle known types (AND, OR, COURSE, etc.) by creating proper nodes
   * 4. Handle unknown types by adding to unknownPhrases array
   * 5. Return clean nodes or null (null means "this should be ignored")
   *
   * @param {*} node - Current node being processed
   * @returns {Object|null} - Processed AST node or null if unknown/invalid
   */
  function processNode(node) {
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
      // This handles cases like "CSE 373, MATH 126" (comma-separated courses)
      const children = [];
      for (const item of result) {
        const processed = processNode(item);
        if (processed) children.push(processed);
      }
      return children.length > 0 ? createLogicalNode("AND", children) : null;
    }

    // STEP 3: Handle structured objects (things with a 'type' field)
    if (typeof result === "object" && result.type) {
      switch (result.type) {
        case "AND":
        case "OR":
          // Logical operations - process all children recursively
          const children = Array.isArray(result.children)
            ? result.children
            : [result.children];
          const processedChildren = children.map(processNode).filter(Boolean);
          return processedChildren.length > 0
            ? createLogicalNode(result.type, processedChildren)
            : null;

        case "COURSE":
          // Course reference - already a proper course node from grammar
          return result;

        case "CONSTRAINT":
          // Grade constraint - process the child and wrap it
          const constrainedChild = processNode(result.child);
          return constrainedChild
            ? createConstraintNode(result.minGrade, constrainedChild)
            : null;

        case "ATTRIBUTE":
          // Attribute requirement (major, standing, etc.) - already properly formed
          return result;

        case "MINIMUM_OF":
          // Minimum of requirement - already properly formed
          return result;

        case "QUERY":
          // Query requirement - already properly formed
          return result;

        case "UNKNOWN":
          // Unknown phrase - DON'T create a node, just collect the text
          const unknownText =
            result.text || result.value || result.note || "unrecognized text";
          unknownPhrases.push(unknownText);
          return null; // Important: return null so this doesn't become a node

        default:
          // Any other type we don't recognize - add to unknown phrases
          const unrecognizedText =
            result.text || result.value || JSON.stringify(result);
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

// ========== EXPORTED FUNCTIONS ==========
// We only export what's actually used by the rest of the system
module.exports = {
  parsePrerequisiteWithNotes, // Main function for parsing with unknown phrase collection
  createLogicalNode, // For creating AND/OR nodes
  createCourseNode, // For creating course nodes
  createConstraintNode, // For creating grade constraint nodes
  createAttributeNode, // For creating major/standing attribute nodes
  createMinimumOfNode, // For creating minimum-of nodes
  createQueryNode, // For creating query nodes
  deepFlatten, // Utility for flattening nested arrays
};
