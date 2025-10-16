# ========== NEARLEY GRAMMAR FOR COURSE PREREQUISITES ==========
# File: backend/src/parser/prereq.ne
#
# ========== WHY THIS GRAMMAR EXISTS ==========
# Course prerequisites come in messy, natural language strings like:
# - "CSE 373 and PHY 122/124, or PHY 126; MAT 132 or equivalent"
# - "C or higher in CSE 303 and permission of instructor"
#
# This grammar transforms that chaos into clean, logical AST trees that can be:
# - Stored in MongoDB using our Mongoose schemas
# - Processed by prerequisite checking algorithms
# - Validated against student transcripts
#
# ========== OPERATOR PRECEDENCE (CRITICAL!) ==========
# Higher precedence = tighter binding = evaluated first
# 1. HIGHEST: AND, "/" (slash), "," (comma) - these bind tightest
# 2. MIDDLE:  OR - looser than AND, so "A and B or C" = "(A and B) or C"
# 3. LOWEST:  ";" (semicolon) - weakest, acts as high-level AND separator
#
# ========== SLASH NOTATION HANDLING ==========
# Special case: "PHY 122/124" means "PHY 122 OR PHY 124"
# This is handled as a single Term that expands to an OR node
# Example: "CSE 373 and PHY 122/124" becomes "CSE 373 AND (PHY 122 OR PHY 124)"
#
# ========== CASE-INSENSITIVE KEYWORDS ==========
# We use Nearley's "i" flag for case insensitivity: "or"i, "and"i, etc.
# This is preferred over lexer regex patterns when using Nearley
#
# Example: "CSE 373 and PHY 122, or PHY 126; MAT 132"
# Parses as: "((CSE 373 and PHY 122) or PHY 126) and MAT 132"
#
# ========== GRAMMAR STRUCTURE ==========
# We use a layered approach where each layer handles one precedence level:
# Main -> SemicolonExpr -> OrExpr -> AndExpr -> Term
# This ensures correct precedence without ambiguity.

# Declare typescript
# @preprocessor typescript

# Define the lexer/tokenizer using Moo
@lexer lexer

# ========== POST-PROCESSING IMPORTS ==========
# Import functions that clean up Nearley's raw output into nice AST nodes
@{%
  const { createLogicalNode, createCourseNode, createConstraintNode, createAttributeNode, deepFlatten } = require('./prereq-postprocess.cjs');

  // ========== CHAIN BUILDER HELPER ==========
  // Nearley's repetition syntax produces: [first, [[op1, item1], [op2, item2], ...]]
  // This helper converts that into a left-associative tree: ((first op1 item1) op2 item2)
  //
  // WHY LEFT-ASSOCIATIVE?
  // "A and B and C" should be "((A and B) and C)", not "(A and (B and C))"
  // This matters for evaluation order and debugging.
  function buildChain(op, first, rest) {
    if (!rest || rest.length === 0) return first;
    let current = first;
    for (const r of rest) {
      // Each repetition structure ends with the factor/expression we want
      const right = r[r.length - 1];
      current = createLogicalNode(op, [current, right]);
    }
    return current;
  }
%}

# ========== PRECEDENCE LAYERS ==========
# Each layer handles one precedence level, ensuring correct parsing order

# --- ENTRY POINT ---
# Every prerequisite string starts here
Main -> _ SemicolonExpr _ ".":*{%
  d => deepFlatten(d[1])
%}

# --- LAYER 1: SEMICOLON (Lowest Precedence) ---
# Semicolons act as high-level AND separators
# Example: "CSE 373; MAT 132" = "CSE 373 AND MAT 132"
# Also handles optional "and" after semicolon: "BIO 325; and C or higher..."
SemicolonExpr -> SemicolonExpr _ ";" _ %and:? _ Statement {%
  d => createLogicalNode('AND', [d[0], d[6]])
%}
            | Statement {%
  d => d[0]
%}

# --- STATEMENT LEVEL ---
# Each statement is either a grade requirement (which consumes everything until semicolon)
# or a major/standing requirement, or a regular OR expression
Statement -> GradeRequirement {% d => d[0] %}
           | GradeRequirementColon {% d => d[0] %}
           | MajorRequirement {% d => d[0] %}
           | StandingRequirement {% d => d[0] %}
           | OrExpr {% d => d[0] %}
           | GradeCourseList {% d => d[0] %}
           | UnknownPhrase {% d => d[0] %}

# --- LAYER 2: OR (Middle Precedence) ---
# Handles "or" and ", or" (comma-or)
# Example: "CSE 373 or CSE 417" creates an OR node
OrExpr -> AndExpr ( _ ("," _):? %or _ AndExpr ):* (_ (%or _ | %and _):? UnknownPhrase):? {%
  d => {
    const mainResult = buildChain('OR', d[0], d[1]);
    const unknownPhrase = d[2] ? d[2][2] : null;
    if (unknownPhrase) {
      return createLogicalNode("AND", [mainResult, unknownPhrase]);
    }
    return mainResult;
  }
%}

# --- LAYER 3: AND (Highest Precedence) ---
# Handles "and", "/" (slash), and "," (comma) as AND operations
# These bind most tightly: "A and B or C" = "(A and B) or C"
AndExpr -> Term ( _ (%and | "/" | ",") _ Term ):* {%
  d => buildChain('AND', d[0], d[1])
%}

# ========== TERM DEFINITIONS ==========
# Terms are the basic building blocks that get combined by logical operators

# --- TERM TYPES ---
# A term can be any of these fundamental elements:
Term -> Course                # "CSE 373"
      | SlashNotation         # "PHY 122/124" (means PHY 122 OR PHY 124)
      | Group                 # "(CSE 373 or CSE 417)"
      | UnknownPhrase         # "permission of instructor"

# ========== ATOMIC ELEMENTS ==========

# --- COURSE CODES ---
# Matches patterns like "CSE 373", "MATH 126", etc.
# Creates a COURSE node in the AST
Course -> %COURSE_CODE {%
  d => createCourseNode(d[0])
%}

# --- SLASH NOTATION FOR COURSE ALTERNATIVES ---
# Handles patterns like "PHY 122/124" which means "PHY 122 OR PHY 124"
# This is a common shorthand in course catalogs
SlashNotation -> %COURSE_CODE ( "/" %NUMBER ):+ {%
  d => {
    // Extract the prefix and first number from COURSE_CODE
    const courseCode = d[0].text || d[0].value || d[0];
    const match = courseCode.match(/^([A-Za-z]{3})\s+(\d{3}[A-Za-z]?)$/);

    if (!match) {
      // Fallback - just return the original course
      return createCourseNode(courseCode);
    }

    const prefix = match[1];
    const firstNumber = match[2];
    const additionalNumbers = d[1].map(item => item[1].text || item[1].value || item[1]);

    // Create course nodes for each combination
    const courses = [firstNumber, ...additionalNumbers].map(num =>
      createCourseNode(`${prefix} ${num}`)
    );

    // Return an OR node containing all the course alternatives
    return createLogicalNode('OR', courses);
  }
%}

# --- PARENTHETICAL GROUPS ---
# Handles explicit grouping with parentheses
# Example: "(CSE 373 or CSE 417)" - the parens control precedence
Group -> "(" _ Statement _ ")" {%
  d => d[2]
%}

# --- GRADE REQUIREMENTS ---
# These consume entire statements up to semicolon - no interference from OR/AND precedence
# Constraint node wraps the entire course structure (single course or logical node)
GradeRequirement -> %GRADE _ %or _ %higher _ %IN_KW _ GradeCourseList (_ (%or _ | %and _):? UnknownPhrase):? {%
  d => {
    const grade = d[0].value || d[0].text || d[0];
    const courseList = d[8];
    const unknownPhrase = d[9] ? d[9][2] : null;

    // Create the constraint node
    const constraintResult = createConstraintNode(grade, courseList);

    // If there's an unknown phrase, create an AND node with the constraint and the unknown
    if (unknownPhrase) {
      return createLogicalNode("AND", [constraintResult, unknownPhrase]);
    }

    return constraintResult;
  }
%}

# --- GRADE REQUIREMENTS WITH COLON ---
# These consume entire statements up to semicolon - no interference from OR/AND precedence
# Constraint node wraps the entire course structure (single course or logical node)
GradeRequirementColon -> %GRADE _ %or _ %higher ":" _ GradeCourseList (_ (%or _ | %and _):? UnknownPhrase):? {%
  d => {
    const grade = d[0].value || d[0].text || d[0];
    const courseList = d[7];
    const unknownPhrase = d[8] ? d[8][2] : null;

    // Create the constraint node
    const constraintResult = createConstraintNode(grade, courseList);

    // If there's an unknown phrase, create an AND node with the constraint and the unknown
    if (unknownPhrase) {
      return createLogicalNode("AND", [constraintResult, unknownPhrase]);
    }

    return constraintResult;
  }
%}

# --- GRADE-SPECIFIC COURSE LIST ---
# This is separate from general OR/AND expressions to avoid precedence conflicts
# Consumes courses until end of statement (semicolon or end of input)
GradeCourseList -> Course GradeCourseListContinuation {%
  d => {
    const firstCourse = d[0];
    const continuation = d[1];

    if (!continuation || continuation.length === 0) {
      // No continuation, return single course
      return firstCourse;
    }

    // Check if any operator in the continuation is "and"
    const hasAnd = continuation.some(item => {
      const operator = item[1][0]; // The operator is nested: item[1][0] contains the actual token
      return (operator && ((operator.text && operator.text.toLowerCase() === 'and') ||
                          (operator.value && operator.value.toLowerCase() === 'and')));
    });

    // Collect all courses
    const allCourses = [firstCourse];
    for (const item of continuation) {
      const course = item[3];   // The next course - index 3 in the structure
      allCourses.push(course);
    }

    // Create the appropriate logical structure
    // Grade requirements default to OR unless explicitly AND
    if (hasAnd) {
      return createLogicalNode('AND', allCourses);
    } else {
      return createLogicalNode('OR', allCourses);
    }
  }
%}

# Continuation for grade course lists - greedy parsing until statement end
GradeCourseListContinuation -> ( _ ("," | %or | %and) _ Course ):* {%
  d => d[0] // Return the array of continuations (may be empty)
%}

# --- MAJOR REQUIREMENTS ---
# Handles patterns like "CSE major", "CSE or ISE major", "CSE, ISE or DAS major"
# Use deterministic parsing to avoid ambiguity
MajorRequirement -> Major MajorListEnd _ %major (_ (%or _ | %and _):? UnknownPhrase):? {%
  d => {
    const first = d[0];
    const continuation = d[1];
    const unknownPhrase = d[4] ? d[4][2] : null;

    let majorResult;
    if (!continuation || continuation.length === 0) {
      // No continuation, return single major
      majorResult = first;
    } else {
      const allMajors = [first];
      for (const major of continuation) {
        allMajors.push(major[2]);
      }
      majorResult = createLogicalNode("OR", allMajors);
    }

    // If there's an unknown phrase, create an AND node with the major and the unknown
    if (unknownPhrase) {
      return createLogicalNode("AND", [majorResult, unknownPhrase]);
    }

    return majorResult;
  }
%}

# --- MAJOR LIST ---
# Deterministic parsing for major lists - forces longest match first
MajorListEnd -> (("," | _ %or ) _ Major ):* {%
  d => d[0]
%}

Major -> %MAJOR_CODE _ %major:?{%
  d => createAttributeNode("MAJOR", d[0].value)
%}

# --- STANDING REQUIREMENTS ---
# Handles patterns like "U2 standing", "U3 or U4 standing", "U2 or higher standing"
# Use deterministic parsing to avoid ambiguity and create attribute nodes
StandingRequirement -> Standing StandingListEnd _ %standing (_ (%or _ | %and _):? UnknownPhrase):? {%
  d => {
    const first = d[0];
    const continuation = d[1];
    const unknownPhrase = d[4] ? d[4][2] : null;

    let standingResult;
    if (!continuation || continuation.length === 0) {
      // Single standing case
      standingResult = first;
    } else {
      // Multiple standings case - create OR node
      const allStandings = [first];
      for (const item of continuation) {
        // Structure from StandingListEnd: [operator, _, Standing]
        if (item && item[2]) {
          allStandings.push(item[2]);
        }
      }
      standingResult = createLogicalNode("OR", allStandings);
    }

    // If there's an unknown phrase, create an AND node with the standing and the unknown
    if (unknownPhrase) {
      return createLogicalNode("AND", [standingResult, unknownPhrase]);
    }

    return standingResult;
  }
%}

# StandingListEnd - forces completion by requiring "standing" keyword
StandingListEnd -> ( ("," | _ %or) _ Standing ):* {%
  d => d[0] // Return the continuation array
%}

Standing -> %STANDING_CODE _ %standing:? (_ %or _ %higher):?{%
  d => {
      if (d[3]) {
        return createAttributeNode("STANDING", d[0].value, ">=");
      }

      return createAttributeNode("STANDING", d[0].value)
  }
%}

# --- UNKNOWN PHRASES ---
# Anything we can't parse structurally gets captured as an unknown phrase
# These will bubble up to the root level as notes for manual review
# Examples: "permission of instructor", "equivalent proficiency", etc.
UnknownPhrase -> %UNKNOWN_PHRASE {%
  d => ({ type: 'UNKNOWN', text: d[0].text || d[0].value || d[0] })
%}

# ========== WHITESPACE HANDLING ==========
# Define what "_" means: zero or more whitespace characters
# This is crucial for parsing - without it, "CSE373" would be different from "CSE 373"
_ -> %WS:* {%
  () => null
%}


# ========== LEXER (TOKENIZER) DEFINITIONS ==========
# The lexer breaks the input string into tokens before the grammar processes them
# Token order matters! More specific patterns must come before general ones.

@{%
const moo = require("moo");

const lexer = moo.compile({
  // ========== WHITESPACE ==========
  WS:      /[ \t\u00A0]+/,              // Spaces, tabs, and non-breaking spaces
  NL:      { match: /\n/, lineBreaks: true },  // Newlines (with line break tracking)

  // ========== KEYWORDS ==========
  // Case-insensitive patterns using character classes
  "or":      /\b[Oo][Rr]\b/,            // "or", "Or", "OR", etc.
  "and":     /\b[Aa][Nn][Dd]\b/,        // "and", "And", "AND", etc.
  "IN_KW":   /\b[Ii][Nn]\b/,            // "in", "In", "IN", etc.
  "higher":  /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,  // "higher", "Higher", etc.
  "major":   /\b[Mm][Aa][Jj][Oo][Rr]\b/,      // "major", "Major", etc.
  "standing": /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/, // "standing", etc.

  // ========== PUNCTUATION ==========
  // These create the logical structure of prerequisites
  "(": "(",                             // Opening parenthesis for grouping
  ")": ")",                             // Closing parenthesis
  ",": ",",                             // Comma (acts as AND in most contexts)
  ";": ";",                             // Semicolon (acts as high-level AND)
  "/": "/",                             // Slash (acts as AND, common in course lists)
  ":": ":",                             // Colon (for grade requirements)
  ".": ".",

  // ========== SPECIFIC TOKENS ==========
  // Order matters! More specific patterns first, then general ones.

  // Full course codes like "CSE 373", "MATH 126" - exactly 3 letters + space + 3 digits + optional letter
  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  // Course numbers like "122", "124", "373" (for slash notation)
  NUMBER: /\d{3}[A-Za-z]?/,

  // GRADE token with lookahead to ensure it's part of a grade requirement
  // Now supports plus/minus modifiers like "B-", "A+", etc.
  GRADE: {
    match: /[A-DF][+-]?(?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: s => s.toUpperCase()          // Normalize to uppercase
  },

  // Major codes like "CSE", "ISE", "DAS" - exactly 3 capital letters
  // Matches when followed by "major" or when part of a major list (followed by comma/or)
  MAJOR_CODE: /[A-Z]{3}(?=\s+(?:[Mm][Aa][Jj][Oo][Rr]|[Oo][Rr])|,|\s*$)/,

  // Standing codes like "U2", "U3", "U4" before "standing"
  STANDING_CODE: /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  // ========== UNKNOWN PHRASES ==========
  // This captures anything that doesn't match the specific patterns above
  // More greedy pattern that captures longer phrases
  UNKNOWN_PHRASE: {
    match: /[A-Za-z][A-Za-z0-9\s,.\-()/:]+/,
    value: s => s.trim()
  },

  // ========== CATCH-ALL ==========
  // Any single character that doesn't match above patterns
  // This prevents the lexer from crashing on unexpected input
  UNEXPECTED: /./,
});
%}
