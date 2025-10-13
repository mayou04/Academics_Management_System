// This file contains the post-processing functions for our Nearley grammar.
// These functions will transform the parsed output into Mongoose-compatible AST nodes.
// CommonJS version for compatibility with nearleyc output.

/**
 * Recursively flattens nested arrays and removes null/undefined values
 * @param {*} item - Item to flatten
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
 * Creates AND/OR nodes that conform to AndOrNodeSchema
 * @param {string} type - Either 'AND' or 'OR'
 * @param {Array} children - Array of child nodes
 */
function createLogicalNode(type, children) {
  const flattened = deepFlatten(children);
  const childArray = Array.isArray(flattened) ? flattened : [flattened];

  return {
    type,
    children: childArray.filter(Boolean), // Remove nulls
  };
}

/**
 * Creates a course node that conforms to CourseNodeSchema
 * @param {Object} token - The course code token from the lexer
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
 * Creates a constraint node (for grade requirements) that conforms to ConstraintNodeSchema
 * @param {string} grade - The minimum grade (e.g., 'C')
 * @param {Object} child - The child node this constraint applies to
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
 * Creates an attribute node that conforms to AttributeNodeSchema
 * @param {string} attribute - The attribute type ('MAJOR', 'STANDING', etc.)
 * @param {string} value - The value to check against
 * @param {string} comparison - The comparison operation (default '==')
 */
function createAttributeNode(attribute, value, comparison = "==") {
  return {
    type: "ATTRIBUTE",
    attribute: attribute,
    value: value,
    comparison: comparison,
  };
}

/**
 * Main function to create AST nodes - routes to appropriate node type
 * @param {string} type - The node type
 * @param {*} value - The value or children
 * @param {Object} props - Additional properties
 */
function toAST(type, value, props = {}) {
  switch (type) {
    case "AND":
    case "OR":
      return createLogicalNode(type, Array.isArray(value) ? value : [value]);

    case "COURSE":
      return createCourseNode(value);

    case "CONSTRAINT": // For grade requirements
      return createConstraintNode(props.grade, value);

    case "MAJOR":
      // Extract major type from the text (e.g., "CSE major" -> "CSE")
      const majorText = (value.text || value.value || value).toString();
      const majorMatch = majorText.match(/\b([A-Z]+)\s+major/i);
      const majorType = majorMatch ? majorMatch[1].toUpperCase() : majorText;
      return createAttributeNode("MAJOR", majorType);

    case "STANDING":
      // Extract standing from text (e.g., "U3 or U4 standing" -> we'll use the higher one, U4)
      const standingText = (value.text || value.value || value).toString();
      const standingMatch = standingText.match(/\b(U[34])/gi);
      const highestStanding = standingMatch ? standingMatch.sort().pop() : "U1";
      return createAttributeNode("STANDING", highestStanding, ">=");

    case "PERMISSION":
      // Permission is more complex - could be modeled as a special attribute or query
      return createAttributeNode("PERMISSION", "INSTRUCTOR_APPROVAL");

    case "PLACEMENT":
      // Extract level number from placement exam text
      const placementText = (value.text || value.value || value).toString();
      const levelMatch = placementText.match(/level\s+(\d+)/i);
      const level = levelMatch ? parseInt(levelMatch[1]) : 1;
      return createAttributeNode("PLACEMENT_EXAM", level, ">=");

    default:
      // Fallback for any unrecognized types
      return {
        type: type,
        value: value.text || value.value || value,
        ...props,
      };
  }
}

module.exports = {
  toAST,
  createLogicalNode,
  createCourseNode,
  createConstraintNode,
  createAttributeNode,
  deepFlatten,
};
