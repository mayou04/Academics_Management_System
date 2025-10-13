// This file contains the post-processing functions for our Nearley grammar.
// These functions will transform the parsed output into a clean Abstract Syntax Tree (AST).
// CommonJS version for compatibility with nearleyc output.

function toAST(type, value, props = {}) {
  // If the value is an array, it represents logical operands.
  if (Array.isArray(value)) {
    return {
      type,
      operands: value.flat(), // Flatten to handle nested AND/OR structures
    };
  }

  // If the value is a token from the lexer
  if (value && typeof value === "object" && "text" in value) {
    return {
      type,
      value: value.text,
      ...props,
    };
  }

  // For grade requirements, the value is the nested Term (course/group)
  if (type === "GRADE") {
    return {
      ...value, // This will be a COURSE or GROUP node
      ...props, // Add the grade property to it
    };
  }

  // Default case for simple nodes
  return {
    type,
    value: value,
    ...props,
  };
}

module.exports = { toAST };
