# Nearley Grammar for Course Prerequisites
# File: backend/src/parser/prereq.ne

# Define the lexer/tokenizer using Moo
@lexer lexer

# Import post-processing functions from a helper file we will create
@{%
  const { toAST } = require('./prereq-postprocess.cjs');
%}

# --- Main Entry Point ---
# A prerequisite is a logical expression.
Main -> _ Expr _ {% (d) => { const { deepFlatten } = require('./prereq-postprocess.cjs'); return deepFlatten(d[1]); } %}


# --- Logical Expressions ---
# Handles OR operations (lowest precedence)
Expr -> AndExpr
      | Expr _ "or" _ AndExpr {% (d) => toAST('OR', [d[0], d[4]]) %}

# Handles AND operations (higher precedence)
AndExpr -> Term
         | AndExpr _ ("and" | "," | ";") _ Term {% (d) => toAST('AND', [d[0], d[4]]) %}


# --- Basic Building Blocks (Terms) ---
Term -> Course
      | Group
      | GradeRequirement
      | SpecialRequirement


# --- Atomic Elements ---
Course -> %COURSE_CODE {% (d) => toAST('COURSE', d[0]) %}

# Handles parentheses for grouping
Group -> "(" _ Expr _ ")" {% (d) => d[2] %}

# Handles special, non-course requirements
SpecialRequirement -> %MAJOR_REQ {% (d) => toAST('MAJOR', d[0]) %}
                    | %PERMISSION_REQ {% (d) => toAST('PERMISSION', d[0]) %}
                    | %STANDING_REQ {% (d) => toAST('STANDING', d[0]) %}
                    | %PLACEMENT_REQ {% (d) => toAST('PLACEMENT', d[0]) %}


# --- Modifier Rules ---
# Handles grade requirements, e.g., "C or higher in CSE 114"
GradeRequirement -> %GRADE _ "or" _ "higher" _ "in" _ Term {% (d) => toAST('CONSTRAINT', d[8], { grade: d[0].value || d[0].text || d[0] }) %}

# --- Whitespace ---
# Define what "_" means: zero or more whitespace characters
_ -> %WS:* {% () => null %}


# --- Lexer (Tokenizer) Definitions using Moo ---
@{%
const moo = require("moo");

const lexer = moo.compile({
  WS:      /[ \t]+/,
  NL:      { match: /\n/, lineBreaks: true },

  // Keywords (case-insensitive)
  "or":      /\b[Oo][Rr]\b/,
  "and":     /\b[Aa][Nn][Dd]\b/,
  "in":      /\b[Ii][Nn]\b/,
  "higher":  /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,

  // Punctuation
  "(": "(",
  ")": ")",
  ",": ",",
  ";": ";",

  // Terminals
  COURSE_CODE:    /[A-Z]{3}\s\d{3}/,
  GRADE:          { match: /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s+[Ii][Nn])/, value: s => s.toUpperCase() },

  // Special Requirement Tokens (manually case-insensitive)
  MAJOR_REQ:        /\b(?:[Cc][Ss][Ee]|[Ii][Ss][Ee]|[Cc][Ss][Mm])\s+[Mm][Aa][Jj][Oo][Rr]\b/,
  PERMISSION_REQ:   /\b[Pp][Ee][Rr][Mm][Ii][Ss][Ss][Ii][Oo][Nn]\s+[Oo][Ff]\s+(?:[Ii][Nn][Ss][Tt][Rr][Uu][Cc][Tt][Oo][Rr]|[Dd][Ee][Pp][Aa][Rr][Tt][Mm][Ee][Nn][Tt])\b/,
  STANDING_REQ:     /\b[Uu][34]\s+[Oo][Rr]\s+[Uu][34]\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  PLACEMENT_REQ:    /[Ll][Ee][Vv][Ee][Ll]\s+\d+\+?\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s+[Oo][Nn]\s+[Tt][Hh][Ee]\s+[Mm][Aa][Tt][Hh][Ee][Mm][Aa][Tt][Ii][Cc][Ss]\s+[Pp][Ll][Aa][Cc][Ee][Mm][Ee][Nn][Tt]\s+[Ee][Xx][Aa][Mm][Ii][Nn][Aa][Tt][Ii][Oo][Nn]/,

  // Catch-all for any other text that we might want to ignore or flag as an error
  UNEXPECTED:  /./,
});
%}
