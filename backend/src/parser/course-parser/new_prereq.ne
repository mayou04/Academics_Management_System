# ==============================================================================
# UNIFIED PREREQUISITE GRAMMAR (REWRITTEN)
# File: backend/src/parser/prereq.ne
# ==============================================================================

@preprocessor typescript

@lexer lexer

@{%
  import {
    createLogicalNode,
    createCourseNode,
    createConstraintNode,
    createAttributeNode,
    deepFlatten,
  } from "./parser.service";

  // --- HELPER: Build Left-Associative Chains ---
  // Converts [A, [[op, B], [op, C]]] -> ((A op B) op C)
  function buildChain(op: string, first: any, rest: any[]) {
    if (!rest || rest.length === 0) return first;
    let current = first;
    for (const r of rest) {
      // r is [operator_token, _, item]
      const item = r[r.length - 1];
      current = createLogicalNode(op, [current, item]);
    }
    return current;
  }
%}

# ==============================================================================
# 1. ENTRY POINT & SEMICOLONS (Lowest Precedence)
# ==============================================================================

# Flatten the result of the Semicolon chain
Main -> _ SemicolonExpr _ {% d => deepFlatten(d[1]) %}

# Semicolons act as a weak "AND".
# We allow optional "and" after a semicolon (e.g., "Req A; and Req B")
SemicolonExpr -> SemicolonExpr _ ";" (_ %and):? _ OrExpr {%
    d => createLogicalNode('AND', [d[0], d[5]])
  %}
  | OrExpr {% d => d[0] %}

# ==============================================================================
# 2. OR EXPRESSIONS (Middle Precedence)
# ==============================================================================

# Handles "or" keyword.
# Note: We do NOT handle commas here. Commas are usually ANDs in transcript logic,
# unless explicitly inside a "one of: A, B, C" list (handled in QuantifiedReq).
OrExpr -> OrExpr _ %or _ AndExpr {%
    d => createLogicalNode('OR', [d[0], d[4]])
  %}
  | AndExpr {% d => d[0] %}

# ==============================================================================
# 3. AND EXPRESSIONS (High Precedence)
# ==============================================================================

# Handles "and" and ",".
# "CSE 101, CSE 102" is treated as "CSE 101 AND CSE 102"
AndExpr -> AndExpr (_ %and | _ ",") _ Atom {%
    d => createLogicalNode('AND', [d[0], d[3]])
  %}
  | Atom {% d => d[0] %}

# ==============================================================================
# 4. ATOMS (The Building Blocks)
# ==============================================================================

# An Atom is any single requirement unit.
# Because these are all at the same level, they can be mixed with AND/OR freely.

Atom ->
    "(" _ SemicolonExpr _ ")"   {% d => d[2] %}          # 1. Parentheses (Recursion)
  | GradeRequirement            {% d => d[0] %}          # 2. "C or higher in..."
  | MajorRequirement            {% d => d[0] %}          # 3. "CSE Major"
  | StandingRequirement         {% d => d[0] %}          # 4. "U3 Standing"
  | QuantifiedReq               {% d => d[0] %}          # 5. "One of the following..."
  | SlashNotation               {% d => d[0] %}          # 6. "PHY 122/124"
  | Course                      {% d => d[0] %}          # 7. "CSE 373"
  | UnknownPhrase               {% d => d[0] %}          # 8. Fallback

# ==============================================================================
# 5. REQUIREMENT DEFINITIONS
# ==============================================================================

# --- A. GRADE REQUIREMENTS ---
# "C or higher in CSE 101"
# We greedily consume the course list after "in" to ensure "CSE 101 and 102"
# captures both courses into the grade constraint.
GradeRequirement -> %GRADE _ %or _ %higher _ (%IN_KW | ":") _ GradeCourseList {%
  d => {
    const grade = d[0].value;
    const courses = d[7];
    return createConstraintNode(grade, courses);
  }
%}

# Special list for Grades: allows "and"/"or" to bind courses *inside* the constraint
GradeCourseList -> Course ( _ ("," | %or | %and) _ Course ):* {%
  d => {
    const first = d[0];
    const rest = d[1];
    if (!rest || rest.length === 0) return first;

    // Default to AND for comma, unless explicit OR found
    // Logic: "C in CSE 101, CSE 102" usually means C in BOTH.
    const ops = rest.map((r: any) => r[1][0].type); // Check operator types
    const hasOr = ops.includes('or');

    const courses = [first, ...rest.map((r: any) => r[3])];
    return createLogicalNode(hasOr ? 'OR' : 'AND', courses);
  }
%}

# --- B. MAJOR REQUIREMENTS ---
# "CSE Major", "CSE or ISE Major"
MajorRequirement -> MajorList _ %major {%
  d => {
    const majors = d[0];
    if (majors.length === 1) return createAttributeNode("MAJOR", majors[0]);
    return createLogicalNode("OR", majors.map((m: string) => createAttributeNode("MAJOR", m)));
  }
%}

MajorList -> %MAJOR_CODE ( _ ("," | %or) _ %MAJOR_CODE ):* {%
  d => {
    const first = d[0].value;
    const rest = d[1].map((r: any) => r[3].value);
    return [first, ...rest];
  }
%}

# --- C. STANDING REQUIREMENTS ---
# "U3 Standing", "U3 or higher standing"
StandingRequirement -> %STANDING_CODE ( _ %or _ %higher):? _ %standing {%
  d => {
    const code = d[0].value; // e.g., "U3"
    const isHigher = !!d[1]; // Check if "or higher" exists
    return createAttributeNode("STANDING", code, isHigher ? ">=" : "=");
  }
%}

# --- D. QUANTIFIED REQUIREMENTS ---
# "One of the following: A, B, C"
QuantifiedReq -> NumberWord _ %of _ %the _ %following ":":? _ CourseList {%
  d => {
    const count = d[0];
    const courses = d[8]; // Flattened by CourseList rule

    // If CourseList returned an OR/AND node, grab children. Else array.
    let children = courses.children || [courses];

    return {
      type: 'MINIMUM_OF',
      count: count,
      children: children
    };
  }
%}

# Reusable chain for "A, B, C" lists
CourseList -> Course ( _ ("," | %or) _ Course ):* {%
  d => buildChain('OR', d[0], d[1])
%}

# --- E. SLASH NOTATION ---
# "PHY 122/124" -> PHY 122 OR PHY 124
SlashNotation -> %COURSE_CODE ( "/" %NUMBER ):+ {%
  d => {
    const firstFull = d[0].value; // "PHY 122"
    const parts = firstFull.split(" ");
    const dept = parts[0]; // "PHY"

    const numbers = d[1].map((r: any) => r[1].value); // ["124"]

    const courses = [firstFull, ...numbers.map((n: string) => `${dept} ${n}`)]
      .map(c => createCourseNode(c));

    return createLogicalNode('OR', courses);
  }
%}

# --- F. BASIC ELEMENTS ---

Course -> %COURSE_CODE {% d => createCourseNode(d[0].value) %}

NumberWord ->
    %one   {% () => 1 %}
  | %two   {% () => 2 %}
  | %three {% () => 3 %}
  | %four  {% () => 4 %}
  | %five  {% () => 5 %}

UnknownPhrase -> %UNKNOWN_PHRASE {%
  d => ({ type: 'UNKNOWN', text: d[0].value })
%}

# ==============================================================================
# 6. LEXER DEFINITIONS
# ==============================================================================
@{%
import moo from "moo";

const lexer = moo.compile({
  // --- WHITESPACE ---
  WS:      /[ \t\u00A0]+/,

  // --- KEYWORDS (Case Insensitive) ---
  "or":        /\b[Oo][Rr]\b/,
  "and":       /\b[Aa][Nn][Dd]\b/,
  "higher":    /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "IN_KW":     /\b[Ii][Nn]\b/,
  "major":     /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "standing":  /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  "of":        /\b[Oo][Ff]\b/,
  "the":       /\b[Tt][Hh][Ee]\b/,
  "following": /\b[Ff][Oo][Ll][Ll][Oo][Ww][Ii][Nn][Gg]\b/,

  // --- NUMBER WORDS ---
  "one":   /\b[Oo][Nn][Ee]\b/,
  "two":   /\b[Tt][Ww][Oo]\b/,
  "three": /\b[Tt][Hh][Rr][Ee][Ee]\b/,
  "four":  /\b[Ff][Oo][Uu][Rr]\b/,
  "five":  /\b[Ff][Ii][Vv][Ee]\b/,

  // --- OPERATORS ---
  ",": ",",
  ";": ";",
  ":": ":",
  "/": "/",
  "(": "(",
  ")": ")",

  // --- SPECIFIC CODES ---
  // Course: "CSE 101", "AMS 361"
  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  // Just number: "101" (for slash notation)
  NUMBER: /\d{3}[A-Za-z]?/,

  // Grade: "A", "C+", "B-"
  // Must be followed by "or higher" to avoid confusing "A" with a word
  GRADE: {
    match: /[A-DF][+-]?(?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr])/,
    value: x => x.toUpperCase()
  },

  // Major: "CSE", "ISE" (Followed by major/comma/or)
  MAJOR_CODE: /[A-Z]{3}(?=\s+(?:[Mm][Aa][Jj][Oo][Rr]|[Oo][Rr])|,|\s*$)/,

  // Standing: "U2", "U3"
  STANDING_CODE: /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  // --- FALLBACK ---
  // Safe Unknown Phrase: Matches words, but STOPS at logical separators
  UNKNOWN_PHRASE: {
    match: /(?:[^,;()]+?)(?=\s*(?:,|$|;|\bor\b|\band\b))/,
    value: s => s.trim(),
    lineBreaks: true
  },

  // Catch any remaining single chars to prevent crash
  UNEXPECTED: { match: /./, lineBreaks: true }
});
%}

# ==============================================================================
# 7. WHITESPACE RULE
# ==============================================================================

# Matches zero or more whitespace tokens from the lexer.
# The postprocessor returns null so whitespace is ignored in the AST.
_ -> %WS:* {% () => null %}
