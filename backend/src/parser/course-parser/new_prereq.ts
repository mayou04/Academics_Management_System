// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
// Bypasses TS6133. Allow declared but unused functions.
// @ts-ignore
function id(d: any[]): any { return d[0]; }
declare var and: any;
declare var or: any;
declare var GRADE: any;
declare var higher: any;
declare var IN_KW: any;
declare var major: any;
declare var MAJOR_CODE: any;
declare var STANDING_CODE: any;
declare var standing: any;
declare var of: any;
declare var the: any;
declare var following: any;
declare var COURSE_CODE: any;
declare var NUMBER: any;
declare var one: any;
declare var two: any;
declare var three: any;
declare var four: any;
declare var five: any;
declare var UNKNOWN_PHRASE: any;
declare var WS: any;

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

interface NearleyToken {
  value: any;
  [key: string]: any;
};

interface NearleyLexer {
  reset: (chunk: string, info: any) => void;
  next: () => NearleyToken | undefined;
  save: () => any;
  formatError: (token: never) => string;
  has: (tokenType: string) => boolean;
};

interface NearleyRule {
  name: string;
  symbols: NearleySymbol[];
  postprocess?: (d: any[], loc?: number, reject?: {}) => any;
};

type NearleySymbol = string | { literal: any } | { test: (token: any) => boolean };

interface Grammar {
  Lexer: NearleyLexer | undefined;
  ParserRules: NearleyRule[];
  ParserStart: string;
};

const grammar: Grammar = {
  Lexer: lexer,
  ParserRules: [
    {"name": "Main", "symbols": ["_", "SemicolonExpr", "_"], "postprocess": d => deepFlatten(d[1])},
    {"name": "SemicolonExpr$ebnf$1$subexpression$1", "symbols": ["_", (lexer.has("and") ? {type: "and"} : and)]},
    {"name": "SemicolonExpr$ebnf$1", "symbols": ["SemicolonExpr$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "SemicolonExpr$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "SemicolonExpr", "symbols": ["SemicolonExpr", "_", {"literal":";"}, "SemicolonExpr$ebnf$1", "_", "OrExpr"], "postprocess": 
        d => createLogicalNode('AND', [d[0], d[5]])
          },
    {"name": "SemicolonExpr", "symbols": ["OrExpr"], "postprocess": d => d[0]},
    {"name": "OrExpr", "symbols": ["OrExpr", "_", (lexer.has("or") ? {type: "or"} : or), "_", "AndExpr"], "postprocess": 
        d => createLogicalNode('OR', [d[0], d[4]])
          },
    {"name": "OrExpr", "symbols": ["AndExpr"], "postprocess": d => d[0]},
    {"name": "AndExpr$subexpression$1", "symbols": ["_", (lexer.has("and") ? {type: "and"} : and)]},
    {"name": "AndExpr$subexpression$1", "symbols": ["_", {"literal":","}]},
    {"name": "AndExpr", "symbols": ["AndExpr", "AndExpr$subexpression$1", "_", "Atom"], "postprocess": 
        d => createLogicalNode('AND', [d[0], d[3]])
          },
    {"name": "AndExpr", "symbols": ["Atom"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": [{"literal":"("}, "_", "SemicolonExpr", "_", {"literal":")"}], "postprocess": d => d[2]},
    {"name": "Atom", "symbols": ["GradeRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["MajorRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["StandingRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["QuantifiedReq"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["SlashNotation"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["Course"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["UnknownPhrase"], "postprocess": d => d[0]},
    {"name": "GradeRequirement$subexpression$1", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)]},
    {"name": "GradeRequirement$subexpression$1", "symbols": [{"literal":":"}]},
    {"name": "GradeRequirement", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", (lexer.has("or") ? {type: "or"} : or), "_", (lexer.has("higher") ? {type: "higher"} : higher), "_", "GradeRequirement$subexpression$1", "_", "GradeCourseList"], "postprocess": 
        d => {
          const grade = d[0].value;
          const courses = d[7];
          return createConstraintNode(grade, courses);
        }
        },
    {"name": "GradeCourseList$ebnf$1", "symbols": []},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("and") ? {type: "and"} : and)]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1", "symbols": ["_", "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "_", "Course"]},
    {"name": "GradeCourseList$ebnf$1", "symbols": ["GradeCourseList$ebnf$1", "GradeCourseList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "GradeCourseList", "symbols": ["Course", "GradeCourseList$ebnf$1"], "postprocess": 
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
        },
    {"name": "MajorRequirement", "symbols": ["MajorList", "_", (lexer.has("major") ? {type: "major"} : major)], "postprocess": 
        d => {
          const majors = d[0];
          if (majors.length === 1) return createAttributeNode("MAJOR", majors[0]);
          return createLogicalNode("OR", majors.map((m: string) => createAttributeNode("MAJOR", m)));
        }
        },
    {"name": "MajorList$ebnf$1", "symbols": []},
    {"name": "MajorList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "MajorList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "MajorList$ebnf$1$subexpression$1", "symbols": ["_", "MajorList$ebnf$1$subexpression$1$subexpression$1", "_", (lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE)]},
    {"name": "MajorList$ebnf$1", "symbols": ["MajorList$ebnf$1", "MajorList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "MajorList", "symbols": [(lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE), "MajorList$ebnf$1"], "postprocess": 
        d => {
          const first = d[0].value;
          const rest = d[1].map((r: any) => r[3].value);
          return [first, ...rest];
        }
        },
    {"name": "StandingRequirement$ebnf$1$subexpression$1", "symbols": ["_", (lexer.has("or") ? {type: "or"} : or), "_", (lexer.has("higher") ? {type: "higher"} : higher)]},
    {"name": "StandingRequirement$ebnf$1", "symbols": ["StandingRequirement$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "StandingRequirement$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "StandingRequirement", "symbols": [(lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE), "StandingRequirement$ebnf$1", "_", (lexer.has("standing") ? {type: "standing"} : standing)], "postprocess": 
        d => {
          const code = d[0].value; // e.g., "U3"
          const isHigher = !!d[1]; // Check if "or higher" exists
          return createAttributeNode("STANDING", code, isHigher ? ">=" : "=");
        }
        },
    {"name": "QuantifiedReq$ebnf$1", "symbols": [{"literal":":"}], "postprocess": id},
    {"name": "QuantifiedReq$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "QuantifiedReq", "symbols": ["NumberWord", "_", (lexer.has("of") ? {type: "of"} : of), "_", (lexer.has("the") ? {type: "the"} : the), "_", (lexer.has("following") ? {type: "following"} : following), "QuantifiedReq$ebnf$1", "_", "CourseList"], "postprocess": 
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
        },
    {"name": "CourseList$ebnf$1", "symbols": []},
    {"name": "CourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "CourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "CourseList$ebnf$1$subexpression$1", "symbols": ["_", "CourseList$ebnf$1$subexpression$1$subexpression$1", "_", "Course"]},
    {"name": "CourseList$ebnf$1", "symbols": ["CourseList$ebnf$1", "CourseList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "CourseList", "symbols": ["Course", "CourseList$ebnf$1"], "postprocess": 
        d => buildChain('OR', d[0], d[1])
        },
    {"name": "SlashNotation$ebnf$1$subexpression$1", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1$subexpression$2", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1", "SlashNotation$ebnf$1$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "SlashNotation", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE), "SlashNotation$ebnf$1"], "postprocess": 
        d => {
          const firstFull = d[0].value; // "PHY 122"
          const parts = firstFull.split(" ");
          const dept = parts[0]; // "PHY"
        
          const numbers = d[1].map((r: any) => r[1].value); // ["124"]
        
          const courses = [firstFull, ...numbers.map((n: string) => `${dept} ${n}`)]
            .map(c => createCourseNode(c));
        
          return createLogicalNode('OR', courses);
        }
        },
    {"name": "Course", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)], "postprocess": d => createCourseNode(d[0].value)},
    {"name": "NumberWord", "symbols": [(lexer.has("one") ? {type: "one"} : one)], "postprocess": () => 1},
    {"name": "NumberWord", "symbols": [(lexer.has("two") ? {type: "two"} : two)], "postprocess": () => 2},
    {"name": "NumberWord", "symbols": [(lexer.has("three") ? {type: "three"} : three)], "postprocess": () => 3},
    {"name": "NumberWord", "symbols": [(lexer.has("four") ? {type: "four"} : four)], "postprocess": () => 4},
    {"name": "NumberWord", "symbols": [(lexer.has("five") ? {type: "five"} : five)], "postprocess": () => 5},
    {"name": "UnknownPhrase", "symbols": [(lexer.has("UNKNOWN_PHRASE") ? {type: "UNKNOWN_PHRASE"} : UNKNOWN_PHRASE)], "postprocess": 
        d => ({ type: 'UNKNOWN', text: d[0].value })
        },
    {"name": "_$ebnf$1", "symbols": []},
    {"name": "_$ebnf$1", "symbols": ["_$ebnf$1", (lexer.has("WS") ? {type: "WS"} : WS)], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "_", "symbols": ["_$ebnf$1"], "postprocess": () => null}
  ],
  ParserStart: "Main",
};

export default grammar;
