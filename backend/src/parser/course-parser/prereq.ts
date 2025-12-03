// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
// Bypasses TS6133. Allow declared but unused functions.
// @ts-nocheck
/* eslint-disable @typescript-eslint/no-explicit-any */
/* eslint-disable @typescript-eslint/no-unused-vars */
function id(d: any[]): any {
  return d[0];
}
declare var and: any;
declare var of: any;
declare var the: any;
declare var following: any;
declare var any: any;
declare var DEPT_CODE: any;
declare var MAJOR_CODE: any;
declare var UNKNOWN_PHRASE: any;
declare var courses: any;
declare var one: any;
declare var two: any;
declare var three: any;
declare var four: any;
declare var five: any;
declare var or: any;
declare var COURSE_CODE: any;
declare var NUMBER: any;
declare var GRADE: any;
declare var higher: any;
declare var IN_KW: any;
declare var major: any;
declare var standing: any;
declare var STANDING_CODE: any;
declare var WS: any;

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

import moo from "moo";
import {
  createLogicalNode,
  createCourseNode,
  createConstraintNode,
  createAttributeNode,
  deepFlatten,
} from "./parser.service";

const lexer = moo.compile({
  // ========== WHITESPACE ==========
  WS: /[ \t\u00A0]+/, // Spaces, tabs, and non-breaking spaces
  NL: { match: /\n/, lineBreaks: true }, // Newlines (with line break tracking)

  // ========== KEYWORDS ==========
  // Case-insensitive patterns using character classes
  or: /\b[Oo][Rr]\b/, // "or", "Or", "OR", etc.
  and: /\b[Aa][Nn][Dd]\b/, // "and", "And", "AND", etc.
  IN_KW: /\b[Ii][Nn]\b/, // "in", "In", "IN", etc.
  higher: /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/, // "higher", "Higher", etc.
  major: /\b[Mm][Aa][Jj][Oo][Rr]\b/, // "major", "Major", etc.
  standing: /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/, // "standing", etc.
  following: /\b[Ff][Oo][Ll][Ll][Oo][Ww][Ii][Nn][Gg]\b/, // "following", etc.
  courses: /\b[Cc][Oo][Uu][Rr][Ss][Ee][Ss]?\b/, // "course", "courses", etc.
  any: /\b[Aa][Nn][Yy]\b/, // "any", "Any", etc.
  of: /\b[Oo][Ff]\b/, // "of", "Of", etc.
  the: /\b[Tt][Hh][Ee]\b/, // "the", "The", etc.

  // ========== NUMBER WORDS ==========
  // For quantified requirements like "one of the following"
  one: /\b[Oo][Nn][Ee]\b/, // "one", "One", etc.
  two: /\b[Tt][Ww][Oo]\b/, // "two", "Two", etc.
  three: /\b[Tt][Hh][Rr][Ee][Ee]\b/, // "three", "Three", etc.
  four: /\b[Ff][Oo][Uu][Rr]\b/, // "four", "Four", etc.
  five: /\b[Ff][Ii][Vv][Ee]\b/, // "five", "Five", etc.

  // ========== PUNCTUATION ==========
  // These create the logical structure of prerequisites
  "(": "(", // Opening parenthesis for grouping
  ")": ")", // Closing parenthesis
  ",": ",", // Comma (acts as AND in most contexts)
  ";": ";", // Semicolon (acts as high-level AND)
  "/": "/", // Slash (acts as AND, common in course lists)
  ":": ":", // Colon (for grade requirements)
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
    value: (s) => s.toUpperCase(), // Normalize to uppercase
  },

  // Major codes like "CSE", "ISE", "DAS" - exactly 3 capital letters
  // Matches when followed by "major" or when part of a major list (followed by comma/or)
  MAJOR_CODE: /[A-Z]{3}(?=\s+(?:[Mm][Aa][Jj][Oo][Rr]|[Oo][Rr])|,|\s*$)/,

  // Department codes for courses like "PSY courses", "BIO courses"
  // Matches 3-letter codes when followed by "courses" or "course"
  DEPT_CODE: /[A-Z]{3}(?=\s+[Cc][Oo][Uu][Rr][Ss][Ee][Ss]?)/,

  // Standing codes like "U2", "U3", "U4" before "standing"
  STANDING_CODE: /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  // ========== UNKNOWN PHRASES ==========
  // This captures anything that doesn't match the specific patterns above
  // More greedy pattern that captures longer phrases
  UNKNOWN_PHRASE: {
    match: /[A-Za-z][A-Za-z0-9\s,.\-()/:\']+/,
    value: (s) => s.trim(),
  },

  // ========== CATCH-ALL ==========
  // Any single character that doesn't match above patterns
  // This prevents the lexer from crashing on unexpected input
  UNEXPECTED: /./,
});

interface NearleyToken {
  value: any;
  [key: string]: any;
}

interface NearleyLexer {
  reset: (chunk: string, info: any) => void;
  next: () => NearleyToken | undefined;
  save: () => any;
  formatError: (token: never) => string;
  has: (tokenType: string) => boolean;
}

interface NearleyRule {
  name: string;
  symbols: NearleySymbol[];
  postprocess?: (d: any[], loc?: number, reject?: {}) => any;
}

type NearleySymbol = string | { literal: any } | { test: (token: any) => boolean };

interface Grammar {
  Lexer: NearleyLexer | undefined;
  ParserRules: NearleyRule[];
  ParserStart: string;
}

const grammar: Grammar = {
  Lexer: lexer,
  ParserRules: [
    { name: "Main$ebnf$1", symbols: [] },
    { name: "Main$ebnf$1", symbols: ["Main$ebnf$1", { literal: "." }], postprocess: (d) => d[0].concat([d[1]]) },
    { name: "Main", symbols: ["_", "SemicolonExpr", "_", "Main$ebnf$1"], postprocess: (d) => deepFlatten(d[1]) },
    { name: "SemicolonExpr$ebnf$1", symbols: [lexer.has("and") ? { type: "and" } : and], postprocess: id },
    { name: "SemicolonExpr$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "SemicolonExpr",
      symbols: ["SemicolonExpr", "_", { literal: ";" }, "_", "SemicolonExpr$ebnf$1", "_", "Statement"],
      postprocess: (d) => createLogicalNode("AND", [d[0], d[6]]),
    },
    { name: "SemicolonExpr", symbols: ["Statement"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["GradeRequirement"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["GradeRequirementColon"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["MajorRequirement"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["StandingRequirement"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["QuantifiedCourseList"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["QuantifiedDepartment"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["OrExpr"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["GradeCourseList"], postprocess: (d) => d[0] },
    { name: "Statement", symbols: ["UnknownPhrase"], postprocess: (d) => d[0] },
    { name: "QuantifiedCourseList$ebnf$1$subexpression$1", symbols: ["_", "UnknownPhrase"] },
    { name: "QuantifiedCourseList$ebnf$1", symbols: ["QuantifiedCourseList$ebnf$1$subexpression$1"], postprocess: id },
    { name: "QuantifiedCourseList$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "QuantifiedCourseList",
      symbols: [
        "NumberWord",
        "_",
        lexer.has("of") ? { type: "of" } : of,
        "_",
        lexer.has("the") ? { type: "the" } : the,
        "_",
        lexer.has("following") ? { type: "following" } : following,
        { literal: ":" },
        "_",
        "CourseList",
        "QuantifiedCourseList$ebnf$1",
      ],
      postprocess: (d) => {
        const count = d[0]; // Number from NumberWord
        const courseList = d[9]; // CourseList result
        const unknownPhrase = d[10] ? d[10][1] : null;

        // Extract courses from the course list (could be AND or OR node)
        let courses = [];
        if (courseList.type === "OR" || courseList.type === "AND") {
          courses = courseList.children;
        } else {
          courses = [courseList];
        }

        const minimumOfNode = {
          type: "MINIMUM_OF",
          count: count,
          children: courses,
        };

        if (unknownPhrase) {
          return createLogicalNode("AND", [minimumOfNode, unknownPhrase]);
        }

        return minimumOfNode;
      },
    },
    { name: "QuantifiedDepartment$subexpression$1", symbols: ["NumberWord"] },
    { name: "QuantifiedDepartment$subexpression$1", symbols: [lexer.has("any") ? { type: "any" } : any] },
    {
      name: "QuantifiedDepartment$ebnf$1$subexpression$1",
      symbols: [lexer.has("DEPT_CODE") ? { type: "DEPT_CODE" } : DEPT_CODE, "_"],
    },
    {
      name: "QuantifiedDepartment$ebnf$1$subexpression$1",
      symbols: [lexer.has("MAJOR_CODE") ? { type: "MAJOR_CODE" } : MAJOR_CODE, "_"],
    },
    {
      name: "QuantifiedDepartment$ebnf$1$subexpression$1",
      symbols: [lexer.has("UNKNOWN_PHRASE") ? { type: "UNKNOWN_PHRASE" } : UNKNOWN_PHRASE, "_"],
    },
    { name: "QuantifiedDepartment$ebnf$1", symbols: ["QuantifiedDepartment$ebnf$1$subexpression$1"], postprocess: id },
    { name: "QuantifiedDepartment$ebnf$1", symbols: [], postprocess: () => null },
    { name: "QuantifiedDepartment$ebnf$2$subexpression$1", symbols: ["_", "UnknownPhrase"] },
    { name: "QuantifiedDepartment$ebnf$2", symbols: ["QuantifiedDepartment$ebnf$2$subexpression$1"], postprocess: id },
    { name: "QuantifiedDepartment$ebnf$2", symbols: [], postprocess: () => null },
    {
      name: "QuantifiedDepartment",
      symbols: [
        "QuantifiedDepartment$subexpression$1",
        "_",
        "QuantifiedDepartment$ebnf$1",
        lexer.has("courses") ? { type: "courses" } : courses,
        "QuantifiedDepartment$ebnf$2",
      ],
      postprocess: (d) => {
        const quantifier = d[0];
        const departmentInfo = d[2];
        let department = null;

        if (departmentInfo) {
          if (departmentInfo[0].type === "DEPT_CODE" || departmentInfo[0].type === "MAJOR_CODE") {
            department = departmentInfo[0].value;
          } else if (departmentInfo[0].type === "UNKNOWN_PHRASE") {
            department = departmentInfo[0].value || departmentInfo[0].text;
          }
        }

        const unknownPhrase = d[4] ? d[4][1] : null;

        let queryNode;
        if (quantifier === "any" || (quantifier && quantifier.value === "any")) {
          // "any X courses" - no specific count
          queryNode = {
            type: "QUERY",
            department: department,
            minCount: 1,
          };
        } else {
          // "two PSY courses" - specific count
          queryNode = {
            type: "QUERY",
            department: department,
            minCount: quantifier,
          };
        }

        if (unknownPhrase) {
          return createLogicalNode("AND", [queryNode, unknownPhrase]);
        }

        return queryNode;
      },
    },
    { name: "NumberWord", symbols: [lexer.has("one") ? { type: "one" } : one], postprocess: (d) => 1 },
    { name: "NumberWord", symbols: [lexer.has("two") ? { type: "two" } : two], postprocess: (d) => 2 },
    { name: "NumberWord", symbols: [lexer.has("three") ? { type: "three" } : three], postprocess: (d) => 3 },
    { name: "NumberWord", symbols: [lexer.has("four") ? { type: "four" } : four], postprocess: (d) => 4 },
    { name: "NumberWord", symbols: [lexer.has("five") ? { type: "five" } : five], postprocess: (d) => 5 },
    { name: "CourseList$ebnf$1", symbols: [] },
    { name: "CourseList$ebnf$1$subexpression$1$ebnf$1$subexpression$1", symbols: [{ literal: "," }, "_"] },
    {
      name: "CourseList$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["CourseList$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "CourseList$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    { name: "CourseList$ebnf$1$subexpression$1$subexpression$1", symbols: [lexer.has("or") ? { type: "or" } : or] },
    { name: "CourseList$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "," }] },
    {
      name: "CourseList$ebnf$1$subexpression$1",
      symbols: [
        "_",
        "CourseList$ebnf$1$subexpression$1$ebnf$1",
        "CourseList$ebnf$1$subexpression$1$subexpression$1",
        "_",
        "Course",
      ],
    },
    {
      name: "CourseList$ebnf$1",
      symbols: ["CourseList$ebnf$1", "CourseList$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    { name: "CourseList", symbols: ["Course", "CourseList$ebnf$1"], postprocess: (d) => buildChain("OR", d[0], d[1]) },
    { name: "OrExpr$ebnf$1", symbols: [] },
    { name: "OrExpr$ebnf$1$subexpression$1$ebnf$1$subexpression$1", symbols: [{ literal: "," }, "_"] },
    {
      name: "OrExpr$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["OrExpr$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "OrExpr$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "OrExpr$ebnf$1$subexpression$1",
      symbols: ["_", "OrExpr$ebnf$1$subexpression$1$ebnf$1", lexer.has("or") ? { type: "or" } : or, "_", "AndExpr"],
    },
    {
      name: "OrExpr$ebnf$1",
      symbols: ["OrExpr$ebnf$1", "OrExpr$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    {
      name: "OrExpr$ebnf$2$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or, "_"],
    },
    {
      name: "OrExpr$ebnf$2$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and, "_"],
    },
    {
      name: "OrExpr$ebnf$2$subexpression$1$ebnf$1",
      symbols: ["OrExpr$ebnf$2$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "OrExpr$ebnf$2$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    { name: "OrExpr$ebnf$2$subexpression$1", symbols: ["_", "OrExpr$ebnf$2$subexpression$1$ebnf$1", "UnknownPhrase"] },
    { name: "OrExpr$ebnf$2", symbols: ["OrExpr$ebnf$2$subexpression$1"], postprocess: id },
    { name: "OrExpr$ebnf$2", symbols: [], postprocess: () => null },
    {
      name: "OrExpr",
      symbols: ["AndExpr", "OrExpr$ebnf$1", "OrExpr$ebnf$2"],
      postprocess: (d) => {
        const mainResult = buildChain("OR", d[0], d[1]);
        const unknownPhrase = d[2] ? d[2][2] : null;
        if (unknownPhrase) {
          return createLogicalNode("AND", [mainResult, unknownPhrase]);
        }
        return mainResult;
      },
    },
    { name: "AndExpr$ebnf$1", symbols: [] },
    { name: "AndExpr$ebnf$1$subexpression$1$subexpression$1", symbols: [lexer.has("and") ? { type: "and" } : and] },
    { name: "AndExpr$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "/" }] },
    { name: "AndExpr$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "," }] },
    {
      name: "AndExpr$ebnf$1$subexpression$1",
      symbols: ["_", "AndExpr$ebnf$1$subexpression$1$subexpression$1", "_", "Term"],
    },
    {
      name: "AndExpr$ebnf$1",
      symbols: ["AndExpr$ebnf$1", "AndExpr$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    { name: "AndExpr", symbols: ["Term", "AndExpr$ebnf$1"], postprocess: (d) => buildChain("AND", d[0], d[1]) },
    { name: "Term", symbols: ["Course"] },
    { name: "Term", symbols: ["SlashNotation"] },
    { name: "Term", symbols: ["Group"] },
    { name: "Term", symbols: ["UnknownPhrase"] },
    {
      name: "Course",
      symbols: [lexer.has("COURSE_CODE") ? { type: "COURSE_CODE" } : COURSE_CODE],
      postprocess: (d) => createCourseNode(d[0]),
    },
    {
      name: "SlashNotation$ebnf$1$subexpression$1",
      symbols: [{ literal: "/" }, lexer.has("NUMBER") ? { type: "NUMBER" } : NUMBER],
    },
    { name: "SlashNotation$ebnf$1", symbols: ["SlashNotation$ebnf$1$subexpression$1"] },
    {
      name: "SlashNotation$ebnf$1$subexpression$2",
      symbols: [{ literal: "/" }, lexer.has("NUMBER") ? { type: "NUMBER" } : NUMBER],
    },
    {
      name: "SlashNotation$ebnf$1",
      symbols: ["SlashNotation$ebnf$1", "SlashNotation$ebnf$1$subexpression$2"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    {
      name: "SlashNotation",
      symbols: [lexer.has("COURSE_CODE") ? { type: "COURSE_CODE" } : COURSE_CODE, "SlashNotation$ebnf$1"],
      postprocess: (d) => {
        // Extract the prefix and first number from COURSE_CODE
        const courseCode = d[0].text || d[0].value || d[0];
        const match = courseCode.match(/^([A-Za-z]{3})\s+(\d{3}[A-Za-z]?)$/);

        if (!match) {
          // Fallback - just return the original course
          return createCourseNode(courseCode);
        }

        const prefix = match[1];
        const firstNumber = match[2];
        const additionalNumbers = d[1].map((item) => item[1].text || item[1].value || item[1]);

        // Create course nodes for each combination
        const courses = [firstNumber, ...additionalNumbers].map((num) => createCourseNode(`${prefix} ${num}`));

        // Return an OR node containing all the course alternatives
        return createLogicalNode("OR", courses);
      },
    },
    { name: "Group", symbols: [{ literal: "(" }, "_", "Statement", "_", { literal: ")" }], postprocess: (d) => d[2] },
    {
      name: "GradeRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or, "_"],
    },
    {
      name: "GradeRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and, "_"],
    },
    {
      name: "GradeRequirement$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["GradeRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "GradeRequirement$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "GradeRequirement$ebnf$1$subexpression$1",
      symbols: ["_", "GradeRequirement$ebnf$1$subexpression$1$ebnf$1", "UnknownPhrase"],
    },
    { name: "GradeRequirement$ebnf$1", symbols: ["GradeRequirement$ebnf$1$subexpression$1"], postprocess: id },
    { name: "GradeRequirement$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "GradeRequirement",
      symbols: [
        lexer.has("GRADE") ? { type: "GRADE" } : GRADE,
        "_",
        lexer.has("or") ? { type: "or" } : or,
        "_",
        lexer.has("higher") ? { type: "higher" } : higher,
        "_",
        lexer.has("IN_KW") ? { type: "IN_KW" } : IN_KW,
        "_",
        "GradeCourseList",
        "GradeRequirement$ebnf$1",
      ],
      postprocess: (d) => {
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
      },
    },
    {
      name: "GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or, "_"],
    },
    {
      name: "GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and, "_"],
    },
    {
      name: "GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "GradeRequirementColon$ebnf$1$subexpression$1",
      symbols: ["_", "GradeRequirementColon$ebnf$1$subexpression$1$ebnf$1", "UnknownPhrase"],
    },
    {
      name: "GradeRequirementColon$ebnf$1",
      symbols: ["GradeRequirementColon$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "GradeRequirementColon$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "GradeRequirementColon",
      symbols: [
        lexer.has("GRADE") ? { type: "GRADE" } : GRADE,
        "_",
        lexer.has("or") ? { type: "or" } : or,
        "_",
        lexer.has("higher") ? { type: "higher" } : higher,
        { literal: ":" },
        "_",
        "GradeCourseList",
        "GradeRequirementColon$ebnf$1",
      ],
      postprocess: (d) => {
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
      },
    },
    {
      name: "GradeCourseList",
      symbols: ["Course", "GradeCourseListContinuation"],
      postprocess: (d) => {
        const firstCourse = d[0];
        const continuation = d[1];

        if (!continuation || continuation.length === 0) {
          // No continuation, return single course
          return firstCourse;
        }

        // Check if any operator in the continuation is "and"
        const hasAnd = continuation.some((item) => {
          const operator = item[1][0]; // The operator is nested: item[1][0] contains the actual token
          return (
            operator &&
            ((operator.text && operator.text.toLowerCase() === "and") ||
              (operator.value && operator.value.toLowerCase() === "and"))
          );
        });

        // Collect all courses
        const allCourses = [firstCourse];
        for (const item of continuation) {
          const course = item[3]; // The next course - index 3 in the structure
          allCourses.push(course);
        }

        // Create the appropriate logical structure
        // Grade requirements default to OR unless explicitly AND
        if (hasAnd) {
          return createLogicalNode("AND", allCourses);
        } else {
          return createLogicalNode("OR", allCourses);
        }
      },
    },
    { name: "GradeCourseListContinuation$ebnf$1", symbols: [] },
    { name: "GradeCourseListContinuation$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "," }] },
    {
      name: "GradeCourseListContinuation$ebnf$1$subexpression$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or],
    },
    {
      name: "GradeCourseListContinuation$ebnf$1$subexpression$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and],
    },
    {
      name: "GradeCourseListContinuation$ebnf$1$subexpression$1",
      symbols: ["_", "GradeCourseListContinuation$ebnf$1$subexpression$1$subexpression$1", "_", "Course"],
    },
    {
      name: "GradeCourseListContinuation$ebnf$1",
      symbols: ["GradeCourseListContinuation$ebnf$1", "GradeCourseListContinuation$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    {
      name: "GradeCourseListContinuation",
      symbols: ["GradeCourseListContinuation$ebnf$1"],
      postprocess: (d) => d[0], // Return the array of continuations (may be empty)
    },
    {
      name: "MajorRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or, "_"],
    },
    {
      name: "MajorRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and, "_"],
    },
    {
      name: "MajorRequirement$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["MajorRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "MajorRequirement$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "MajorRequirement$ebnf$1$subexpression$1",
      symbols: ["_", "MajorRequirement$ebnf$1$subexpression$1$ebnf$1", "UnknownPhrase"],
    },
    { name: "MajorRequirement$ebnf$1", symbols: ["MajorRequirement$ebnf$1$subexpression$1"], postprocess: id },
    { name: "MajorRequirement$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "MajorRequirement",
      symbols: [
        "Major",
        "MajorListEnd",
        "_",
        lexer.has("major") ? { type: "major" } : major,
        "MajorRequirement$ebnf$1",
      ],
      postprocess: (d) => {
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
      },
    },
    { name: "MajorListEnd$ebnf$1", symbols: [] },
    { name: "MajorListEnd$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "," }] },
    {
      name: "MajorListEnd$ebnf$1$subexpression$1$subexpression$1",
      symbols: ["_", lexer.has("or") ? { type: "or" } : or],
    },
    {
      name: "MajorListEnd$ebnf$1$subexpression$1",
      symbols: ["MajorListEnd$ebnf$1$subexpression$1$subexpression$1", "_", "Major"],
    },
    {
      name: "MajorListEnd$ebnf$1",
      symbols: ["MajorListEnd$ebnf$1", "MajorListEnd$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    { name: "MajorListEnd", symbols: ["MajorListEnd$ebnf$1"], postprocess: (d) => d[0] },
    { name: "Major$ebnf$1", symbols: [lexer.has("major") ? { type: "major" } : major], postprocess: id },
    { name: "Major$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "Major",
      symbols: [lexer.has("MAJOR_CODE") ? { type: "MAJOR_CODE" } : MAJOR_CODE, "_", "Major$ebnf$1"],
      postprocess: (d) => createAttributeNode("MAJOR", d[0].value),
    },
    {
      name: "StandingRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("or") ? { type: "or" } : or, "_"],
    },
    {
      name: "StandingRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1",
      symbols: [lexer.has("and") ? { type: "and" } : and, "_"],
    },
    {
      name: "StandingRequirement$ebnf$1$subexpression$1$ebnf$1",
      symbols: ["StandingRequirement$ebnf$1$subexpression$1$ebnf$1$subexpression$1"],
      postprocess: id,
    },
    { name: "StandingRequirement$ebnf$1$subexpression$1$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "StandingRequirement$ebnf$1$subexpression$1",
      symbols: ["_", "StandingRequirement$ebnf$1$subexpression$1$ebnf$1", "UnknownPhrase"],
    },
    { name: "StandingRequirement$ebnf$1", symbols: ["StandingRequirement$ebnf$1$subexpression$1"], postprocess: id },
    { name: "StandingRequirement$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "StandingRequirement",
      symbols: [
        "Standing",
        "StandingListEnd",
        "_",
        lexer.has("standing") ? { type: "standing" } : standing,
        "StandingRequirement$ebnf$1",
      ],
      postprocess: (d) => {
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
      },
    },
    { name: "StandingListEnd$ebnf$1", symbols: [] },
    { name: "StandingListEnd$ebnf$1$subexpression$1$subexpression$1", symbols: [{ literal: "," }] },
    {
      name: "StandingListEnd$ebnf$1$subexpression$1$subexpression$1",
      symbols: ["_", lexer.has("or") ? { type: "or" } : or],
    },
    {
      name: "StandingListEnd$ebnf$1$subexpression$1",
      symbols: ["StandingListEnd$ebnf$1$subexpression$1$subexpression$1", "_", "Standing"],
    },
    {
      name: "StandingListEnd$ebnf$1",
      symbols: ["StandingListEnd$ebnf$1", "StandingListEnd$ebnf$1$subexpression$1"],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    {
      name: "StandingListEnd",
      symbols: ["StandingListEnd$ebnf$1"],
      postprocess: (d) => d[0], // Return the continuation array
    },
    { name: "Standing$ebnf$1", symbols: [lexer.has("standing") ? { type: "standing" } : standing], postprocess: id },
    { name: "Standing$ebnf$1", symbols: [], postprocess: () => null },
    {
      name: "Standing$ebnf$2$subexpression$1",
      symbols: ["_", lexer.has("or") ? { type: "or" } : or, "_", lexer.has("higher") ? { type: "higher" } : higher],
    },
    { name: "Standing$ebnf$2", symbols: ["Standing$ebnf$2$subexpression$1"], postprocess: id },
    { name: "Standing$ebnf$2", symbols: [], postprocess: () => null },
    {
      name: "Standing",
      symbols: [
        lexer.has("STANDING_CODE") ? { type: "STANDING_CODE" } : STANDING_CODE,
        "_",
        "Standing$ebnf$1",
        "Standing$ebnf$2",
      ],
      postprocess: (d) => {
        if (d[3]) {
          return createAttributeNode("STANDING", d[0].value, ">=");
        }

        return createAttributeNode("STANDING", d[0].value);
      },
    },
    {
      name: "UnknownPhrase",
      symbols: [lexer.has("UNKNOWN_PHRASE") ? { type: "UNKNOWN_PHRASE" } : UNKNOWN_PHRASE],
      postprocess: (d) => ({ type: "UNKNOWN", text: d[0].text || d[0].value || d[0] }),
    },
    { name: "_$ebnf$1", symbols: [] },
    {
      name: "_$ebnf$1",
      symbols: ["_$ebnf$1", lexer.has("WS") ? { type: "WS" } : WS],
      postprocess: (d) => d[0].concat([d[1]]),
    },
    { name: "_", symbols: ["_$ebnf$1"], postprocess: () => null },
  ],
  ParserStart: "Main",
};

export default grammar;
