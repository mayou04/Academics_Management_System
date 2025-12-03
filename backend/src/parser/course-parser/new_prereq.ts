// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
// Bypasses TS6133. Allow declared but unused functions.
// @ts-ignore
function id(d: any[]): any { return d[0]; }
declare var and: any;
declare var or: any;
declare var GRADE: any;
declare var higher: any;
declare var better: any;
declare var IN_KW: any;
declare var major: any;
declare var minor: any;
declare var MAJOR_CODE: any;
declare var standing: any;
declare var status: any;
declare var STANDING_CODE: any;
declare var of: any;
declare var the: any;
declare var following: any;
declare var courses: any;
declare var COURSE_CODE: any;
declare var NUMBER: any;
declare var one: any;
declare var two: any;
declare var three: any;
declare var four: any;
declare var five: any;
declare var permission: any;
declare var instructor: any;
declare var department: any;
declare var coordinator: any;
declare var director: any;
declare var program: any;
declare var level: any;
declare var score: any;
declare var on: any;
declare var math: any;
declare var writing: any;
declare var chemistry: any;
declare var placement: any;
declare var exam: any;
declare var MPE: any;
declare var DEC: any;
declare var SBC: any;
declare var WORD: any;
declare var satisfaction: any;
declare var entry: any;
declare var skill: any;
declare var Any: any;
declare var course: any;
declare var UNKNOWN_PHRASE: any;
declare var WS: any;

  import {
    createLogicalNode,
    createCourseNode,
    createConstraintNode,
    createAttributeNode,
    deepFlatten,
    createQueryNode,
  } from "./parser.service";

  // --- CHAIN PROCESSOR ---
  // converting flat lists "A, B, or C" into logical trees
  function processChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;
    const items = [head];
    const ops = [];

    for (const t of tail) {
      // tail element is: [ _, Separator, _, Atom ]
      const opToken = t[1];
      const item = t[3];

      let type = 'COMMA';

      // robustly determine if separator is AND, OR, or COMMA
      if (opToken && opToken.type) type = opToken.type;
      else if (Array.isArray(opToken)) {
         const flatOp = deepFlatten(opToken);
         if (flatOp && typeof flatOp === 'object' && flatOp.type) type = flatOp.type;
         else if (Array.isArray(flatOp)) {
            const last = flatOp.find((x: any) => x && (x.type === 'and' || x.type === 'or'));
            type = last ? last.type : 'comma';
         }
      }
      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    const hasAnd = ops.some(o => o === 'and');

    // "A, B, or C" -> OR
    if (hasOr && !hasAnd) return createLogicalNode('OR', items);

    // "A, B, and C" -> AND
    if ((hasAnd && !hasOr) || (!hasAnd && !hasOr)) return createLogicalNode('AND', items);

    // "A and B or C" -> Mixed logic split by OR
    if (hasOr && hasAnd) {
      let currentAndGroup = [items[0]];
      const orGroups = [];
      for (let i = 0; i < ops.length; i++) {
        if (ops[i] === 'or') {
          if (currentAndGroup.length === 1) orGroups.push(currentAndGroup[0]);
          else orGroups.push(createLogicalNode('AND', currentAndGroup));
          currentAndGroup = [items[i+1]];
        } else {
          currentAndGroup.push(items[i+1]);
        }
      }
      if (currentAndGroup.length === 1) orGroups.push(currentAndGroup[0]);
      else orGroups.push(createLogicalNode('AND', currentAndGroup));
      return createLogicalNode('OR', orGroups);
    }

    return createLogicalNode('AND', items);
  }


import moo from "moo";

const lexer = moo.compile({
  WS:      /[ \t\u00A0]+/,

  "or":        /\b[Oo][Rr]\b/,
  "and":       /\b[Aa][Nn][Dd]\b/,
  "better":    /\b[Bb][Ee][Tt][Tt][Ee][Rr]\b/,
  "higher":    /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "IN_KW":     /\b[Ii][Nn]\b/,
  "major":     /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "minor":     /\b[Mm][Ii][Nn][Oo][Rr]\b/,
  "standing":  /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  "status":    /\b[Ss][Tt][Aa][Tt][Uu][Ss]\b/,
  "of":        /\b[Oo][Ff]\b/,
  "the":       /\b[Tt][Hh][Ee]\b/,
  "following": /\b[Ff][Oo][Ll][Ll][Oo][Ww][Ii][Nn][Gg]\b/,
  "courses":   /\b[Cc][Oo][Uu][Rr][Ss][Ee][Ss]?\b/,
  "Any":       /\b[Aa][Nn][Yy]\b/,

  // Permission Keywords
  "permission": /\b[Pp][Ee][Rr][Mm][Ii][Ss][Ss][Ii][Oo][Nn]\b/,
  "instructor": /\b[Ii][Nn][Ss][Tt][Rr][Uu][Cc][Tt][Oo][Rr]\b/,
  "department": /\b[Dd][Ee][Pp][Aa][Rr][Tt][Mm][Ee][Nn][Tt]\b/,
  "director":   /\b[Dd][Ii][Rr][Ee][Cc][Tt][Oo][Rr]\b/,
  "coordinator":/\b[Cc][Oo][Oo][Rr][Dd][Ii][Nn][Aa][Tt][Oo][Rr]\b/,
  "program":    /\b[Pp][Rr][Oo][Gg][Rr][Aa][Mm]\b/,

  // Placement/Score Keywords
  "level":     /\b[Ll][Ee][Vv][Ee][Ll]\b/,
  "score":     /\b[Ss][Cc][Oo][Rr][Ee]\b/,
  "on":        /\b[Oo][Nn]\b/,
  "math":      /\b(?:[Mm][Aa][Tt][Hh]|[Mm][Aa][Tt][Hh][Ee][Mm][Aa][Tt][Ii][Cc][Ss])\b/,
  "writing":   /\b[Ww][Rr][Ii][Tt][Ii][Nn][Gg]\b/,
  "chemistry": /\b[Cc][Hh][Ee][Mm][Ii][Ss][Tt][Rr][Yy]\b/,
  "placement": /\b[Pp][Ll][Aa][Cc][Ee][Mm][Ee][Nn][Tt]\b/,
  "exam":      /\b(?:[Ee][Xx][Aa][Mm]|[Ee][Xx][Aa][Mm][Ii][Nn][Aa][Tt][Ii][Oo][Nn])\b/,
  "MPE":       /\bMPE\b/,
  "DEC":       /D\.?E\.?C\.?/,
  "SBC":       /\bSBC\b/,
  "satisfaction": /\b[Ss][Aa][Tt][Ii][Ss][Ff][Aa][Cc][Tt][Ii][Oo][Nn]\b/,
  "entry":     /\b[Ee][Nn][Tt][Rr][Yy]\b/,
  "skill":     /\b[Ss][Kk][Ii][Ll][Ll]\b/,

  "one":   /\b[Oo][Nn][Ee]\b/,
  "two":   /\b[Tt][Ww][Oo]\b/,
  "three": /\b[Tt][Hh][Rr][Ee][Ee]\b/,
  "four":  /\b[Ff][Oo][Uu][Rr]\b/,
  "five":  /\b[Ff][Ii][Vv][Ee]\b/,

  ",": ",",
  ";": ";",
  ":": ":",
  "/": "/",
  "(": "(",
  ")": ")",

  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  NUMBER:      { match: /[0-9]+(?:\+)?/, value: (s: any) => s },

  GRADE:       { match: /[A-DF][+-]?(?=\s+[Oo][Rr]\s+(?:[Hh][Ii][Gg][Hh][Ee][Rr]|[Bb][Ee][Tt][Tt][Ee][Rr]))/, value: (x: any) => x.toUpperCase() },
  MAJOR_CODE:  /[A-Z]{3}(?=\s+(?:[Mm][Aa][Jj][Oo][Rr]|[Mm][Ii][Nn][Oo][Rr]|[Oo][Rr])|,|\s*$)/,
  STANDING_CODE: /[Uu]\d+(?=\s+(?:[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|[Ss][Tt][Aa][Tt][Uu][Ss])|\s*,|\s+[Oo][Rr])/,
  WORD:        /[A-Z]+/,

  UNKNOWN_PHRASE: {
    match: /(?:https?:\/\/[^\s,;)]+|[^,;()]+?)(?=\s*(?:,|$|;|\bor\b|\band\b))/,
    value: (s: any) => s.trim(),
    lineBreaks: true
  },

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
    {"name": "SemicolonExpr", "symbols": ["SemicolonExpr", "_", {"literal":";"}, "SemicolonExpr$ebnf$1", "_", "ChainExpr"], "postprocess": 
        d => createLogicalNode('AND', [d[0], d[5]])
          },
    {"name": "SemicolonExpr", "symbols": ["ChainExpr"], "postprocess": d => d[0]},
    {"name": "ChainExpr$ebnf$1", "symbols": []},
    {"name": "ChainExpr$ebnf$1$subexpression$1", "symbols": ["_", "Separator", "_", "Atom"]},
    {"name": "ChainExpr$ebnf$1", "symbols": ["ChainExpr$ebnf$1", "ChainExpr$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "ChainExpr", "symbols": ["Atom", "ChainExpr$ebnf$1"], "postprocess": 
        d => processChain(d[0], d[1])
        },
    {"name": "Separator", "symbols": [{"literal":","}], "postprocess": d => ({ type: 'comma' })},
    {"name": "Separator", "symbols": [(lexer.has("and") ? {type: "and"} : and)], "postprocess": d => ({ type: 'and' })},
    {"name": "Separator", "symbols": [(lexer.has("or") ? {type: "or"} : or)], "postprocess": d => ({ type: 'or' })},
    {"name": "Separator", "symbols": [{"literal":","}, "_", (lexer.has("and") ? {type: "and"} : and)], "postprocess": d => ({ type: 'and' })},
    {"name": "Separator", "symbols": [{"literal":","}, "_", (lexer.has("or") ? {type: "or"} : or)], "postprocess": d => ({ type: 'or' })},
    {"name": "Atom", "symbols": [{"literal":"("}, "_", "SemicolonExpr", "_", {"literal":")"}], "postprocess": d => d[2]},
    {"name": "Atom", "symbols": ["GradeRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["MajorRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["StandingRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["QuantifiedReq"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["QuantifiedDept"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["SlashNotation"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["Course"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["IgnoredRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["UnknownPhrase"], "postprocess": d => d[0]},
    {"name": "GradeRequirement$subexpression$1", "symbols": [(lexer.has("higher") ? {type: "higher"} : higher)]},
    {"name": "GradeRequirement$subexpression$1", "symbols": [(lexer.has("better") ? {type: "better"} : better)]},
    {"name": "GradeRequirement$subexpression$2", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)]},
    {"name": "GradeRequirement$subexpression$2", "symbols": [{"literal":":"}]},
    {"name": "GradeRequirement", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", (lexer.has("or") ? {type: "or"} : or), "_", "GradeRequirement$subexpression$1", "_", "GradeRequirement$subexpression$2", "_", "GradeCourseList"], "postprocess": 
        d => createConstraintNode(d[0].value, d[7])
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
        
          const ops = rest.map((r: any) => {
             const op = r[1][0];
             return op.type || op.text;
          });
        
          const hasOr = ops.some((o: string) => o && o.toLowerCase().includes('or'));
          const courses = [first, ...rest.map((r: any) => r[3])];
        
          return createLogicalNode(hasOr ? 'OR' : 'AND', courses);
        }
        },
    {"name": "MajorRequirement$subexpression$1", "symbols": [(lexer.has("major") ? {type: "major"} : major)]},
    {"name": "MajorRequirement$subexpression$1", "symbols": [(lexer.has("minor") ? {type: "minor"} : minor)]},
    {"name": "MajorRequirement", "symbols": ["MajorList", "_", "MajorRequirement$subexpression$1"], "postprocess": 
        d => {
          const majors = d[0];
          const type = d[2].value.toUpperCase();
          if (majors.length === 1) return createAttributeNode(type, majors[0]);
          return createLogicalNode("OR", majors.map((m: string) => createAttributeNode(type, m)));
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
    {"name": "StandingRequirement$subexpression$1", "symbols": [(lexer.has("standing") ? {type: "standing"} : standing)]},
    {"name": "StandingRequirement$subexpression$1", "symbols": [(lexer.has("status") ? {type: "status"} : status)]},
    {"name": "StandingRequirement", "symbols": ["StandingList", "_", "StandingRequirement$subexpression$1"], "postprocess": 
        d => {
          const codes = d[0];
          if (codes.length === 1) return createAttributeNode("STANDING", codes[0], ">=");
          return createLogicalNode("OR", codes.map((c: string) => createAttributeNode("STANDING", c, "=")));
        }
        },
    {"name": "StandingList$ebnf$1", "symbols": []},
    {"name": "StandingList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "StandingList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "StandingList$ebnf$1$subexpression$1", "symbols": ["_", "StandingList$ebnf$1$subexpression$1$subexpression$1", "_", (lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE)]},
    {"name": "StandingList$ebnf$1", "symbols": ["StandingList$ebnf$1", "StandingList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "StandingList", "symbols": [(lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE), "StandingList$ebnf$1"], "postprocess": 
        d => {
          const first = d[0].value;
          const rest = d[1].map((r: any) => r[3].value);
          return [first, ...rest];
        }
        },
    {"name": "QuantifiedReq$ebnf$1$subexpression$1", "symbols": [(lexer.has("the") ? {type: "the"} : the), "_", (lexer.has("following") ? {type: "following"} : following)]},
    {"name": "QuantifiedReq$ebnf$1", "symbols": ["QuantifiedReq$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "QuantifiedReq$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "QuantifiedReq$ebnf$2", "symbols": [{"literal":":"}], "postprocess": id},
    {"name": "QuantifiedReq$ebnf$2", "symbols": [], "postprocess": () => null},
    {"name": "QuantifiedReq", "symbols": ["NumberWord", "_", (lexer.has("of") ? {type: "of"} : of), "_", "QuantifiedReq$ebnf$1", "QuantifiedReq$ebnf$2", "_", "MixedList"], "postprocess": 
        d => ({ type: 'MINIMUM_OF', count: d[0], children: d[7].children || [d[7]] })
        },
    {"name": "QuantifiedDept", "symbols": ["NumberWord", "_", (lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE), "_", (lexer.has("courses") ? {type: "courses"} : courses)], "postprocess": 
        d => createQueryNode({
          department: d[2].value,
          minCount: d[0]
        })
        },
    {"name": "MixedList$subexpression$1", "symbols": ["Course"]},
    {"name": "MixedList$subexpression$1", "symbols": ["IgnoredRequirement"]},
    {"name": "MixedList$ebnf$1", "symbols": []},
    {"name": "MixedList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "MixedList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "MixedList$ebnf$1$subexpression$1$subexpression$2", "symbols": ["Course"]},
    {"name": "MixedList$ebnf$1$subexpression$1$subexpression$2", "symbols": ["IgnoredRequirement"]},
    {"name": "MixedList$ebnf$1$subexpression$1", "symbols": ["_", "MixedList$ebnf$1$subexpression$1$subexpression$1", "_", "MixedList$ebnf$1$subexpression$1$subexpression$2"]},
    {"name": "MixedList$ebnf$1", "symbols": ["MixedList$ebnf$1", "MixedList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "MixedList", "symbols": ["MixedList$subexpression$1", "MixedList$ebnf$1"], "postprocess": 
        d => {
           // d[0] is [Atom] (from sub-rule parenthesis) -> extract index 0
           const head = d[0][0];
           const tail = d[1];
           const items = [head];
        
           if (tail && tail.length > 0) {
              tail.forEach((t: any) => {
                 // t is [_, Separator, _, [Atom]] -> extract Atom at index 3
                 if (t && t[3]) {
                   items.push(t[3][0]);
                 }
              });
           }
        
           // Mixed lists in "One of the following" are implicitly OR
           return createLogicalNode('OR', items);
        }
        },
    {"name": "SlashNotation$ebnf$1$subexpression$1", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1$subexpression$2", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1", "SlashNotation$ebnf$1$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "SlashNotation", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE), "SlashNotation$ebnf$1"], "postprocess": 
        d => {
          const firstFull = d[0].value;
          const parts = firstFull.split(" ");
          const dept = parts[0];
          const numbers = d[1].map((r: any) => r[1].value);
          const courses = [firstFull, ...numbers.map((n: string) => `${dept} ${n}`)].map(c => createCourseNode(c));
          return createLogicalNode('OR', courses);
        }
        },
    {"name": "Course", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)], "postprocess": d => createCourseNode(d[0].value)},
    {"name": "NumberWord", "symbols": [(lexer.has("one") ? {type: "one"} : one)], "postprocess": () => 1},
    {"name": "NumberWord", "symbols": [(lexer.has("two") ? {type: "two"} : two)], "postprocess": () => 2},
    {"name": "NumberWord", "symbols": [(lexer.has("three") ? {type: "three"} : three)], "postprocess": () => 3},
    {"name": "NumberWord", "symbols": [(lexer.has("four") ? {type: "four"} : four)], "postprocess": () => 4},
    {"name": "NumberWord", "symbols": [(lexer.has("five") ? {type: "five"} : five)], "postprocess": () => 5},
    {"name": "IgnoredRequirement$ebnf$1$subexpression$1", "symbols": [(lexer.has("of") ? {type: "of"} : of), "_"]},
    {"name": "IgnoredRequirement$ebnf$1", "symbols": ["IgnoredRequirement$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "IgnoredRequirement$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("instructor") ? {type: "instructor"} : instructor)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("department") ? {type: "department"} : department)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("coordinator") ? {type: "coordinator"} : coordinator)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("director") ? {type: "director"} : director)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("program") ? {type: "program"} : program)]},
    {"name": "IgnoredRequirement$ebnf$2", "symbols": ["IgnoredRequirement$ebnf$2$subexpression$1"]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$2", "symbols": [(lexer.has("instructor") ? {type: "instructor"} : instructor)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$2", "symbols": [(lexer.has("department") ? {type: "department"} : department)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$2", "symbols": [(lexer.has("coordinator") ? {type: "coordinator"} : coordinator)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$2", "symbols": [(lexer.has("director") ? {type: "director"} : director)]},
    {"name": "IgnoredRequirement$ebnf$2$subexpression$2", "symbols": [(lexer.has("program") ? {type: "program"} : program)]},
    {"name": "IgnoredRequirement$ebnf$2", "symbols": ["IgnoredRequirement$ebnf$2", "IgnoredRequirement$ebnf$2$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "IgnoredRequirement", "symbols": [(lexer.has("permission") ? {type: "permission"} : permission), "_", "IgnoredRequirement$ebnf$1", "IgnoredRequirement$ebnf$2"], "postprocess": d => ({ type: 'UNKNOWN', text: "Permission Requirement" })},
    {"name": "IgnoredRequirement$subexpression$1", "symbols": [(lexer.has("level") ? {type: "level"} : level)]},
    {"name": "IgnoredRequirement$subexpression$1", "symbols": [(lexer.has("score") ? {type: "score"} : score)]},
    {"name": "IgnoredRequirement$ebnf$3$subexpression$1$subexpression$1", "symbols": [(lexer.has("higher") ? {type: "higher"} : higher)]},
    {"name": "IgnoredRequirement$ebnf$3$subexpression$1$subexpression$1", "symbols": [(lexer.has("better") ? {type: "better"} : better)]},
    {"name": "IgnoredRequirement$ebnf$3$subexpression$1", "symbols": ["_", (lexer.has("or") ? {type: "or"} : or), "_", "IgnoredRequirement$ebnf$3$subexpression$1$subexpression$1"]},
    {"name": "IgnoredRequirement$ebnf$3", "symbols": ["IgnoredRequirement$ebnf$3$subexpression$1"], "postprocess": id},
    {"name": "IgnoredRequirement$ebnf$3", "symbols": [], "postprocess": () => null},
    {"name": "IgnoredRequirement$subexpression$2", "symbols": [(lexer.has("on") ? {type: "on"} : on)]},
    {"name": "IgnoredRequirement$subexpression$2", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)]},
    {"name": "IgnoredRequirement$subexpression$2", "symbols": [(lexer.has("of") ? {type: "of"} : of)]},
    {"name": "IgnoredRequirement$ebnf$4$subexpression$1", "symbols": [(lexer.has("the") ? {type: "the"} : the)]},
    {"name": "IgnoredRequirement$ebnf$4", "symbols": ["IgnoredRequirement$ebnf$4$subexpression$1"], "postprocess": id},
    {"name": "IgnoredRequirement$ebnf$4", "symbols": [], "postprocess": () => null},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("math") ? {type: "math"} : math)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("writing") ? {type: "writing"} : writing)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("chemistry") ? {type: "chemistry"} : chemistry)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("placement") ? {type: "placement"} : placement)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("exam") ? {type: "exam"} : exam)]},
    {"name": "IgnoredRequirement$ebnf$5", "symbols": ["IgnoredRequirement$ebnf$5$subexpression$1"]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$2", "symbols": [(lexer.has("math") ? {type: "math"} : math)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$2", "symbols": [(lexer.has("writing") ? {type: "writing"} : writing)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$2", "symbols": [(lexer.has("chemistry") ? {type: "chemistry"} : chemistry)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$2", "symbols": [(lexer.has("placement") ? {type: "placement"} : placement)]},
    {"name": "IgnoredRequirement$ebnf$5$subexpression$2", "symbols": [(lexer.has("exam") ? {type: "exam"} : exam)]},
    {"name": "IgnoredRequirement$ebnf$5", "symbols": ["IgnoredRequirement$ebnf$5", "IgnoredRequirement$ebnf$5$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "IgnoredRequirement", "symbols": ["IgnoredRequirement$subexpression$1", "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER), "IgnoredRequirement$ebnf$3", "_", "IgnoredRequirement$subexpression$2", "_", "IgnoredRequirement$ebnf$4", "_", "IgnoredRequirement$ebnf$5"], "postprocess": d => ({ type: 'UNKNOWN', text: "Placement Exam Score" })},
    {"name": "IgnoredRequirement$subexpression$3", "symbols": [(lexer.has("math") ? {type: "math"} : math)]},
    {"name": "IgnoredRequirement$subexpression$3", "symbols": [(lexer.has("writing") ? {type: "writing"} : writing)]},
    {"name": "IgnoredRequirement$subexpression$3", "symbols": [(lexer.has("chemistry") ? {type: "chemistry"} : chemistry)]},
    {"name": "IgnoredRequirement$subexpression$4", "symbols": [(lexer.has("level") ? {type: "level"} : level)]},
    {"name": "IgnoredRequirement$subexpression$4", "symbols": [(lexer.has("score") ? {type: "score"} : score)]},
    {"name": "IgnoredRequirement", "symbols": ["IgnoredRequirement$subexpression$3", "_", (lexer.has("placement") ? {type: "placement"} : placement), "_", "IgnoredRequirement$subexpression$4", "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)], "postprocess": d => ({ type: 'UNKNOWN', text: "Placement Exam Score" })},
    {"name": "IgnoredRequirement", "symbols": [(lexer.has("MPE") ? {type: "MPE"} : MPE), "_", (lexer.has("level") ? {type: "level"} : level), "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)], "postprocess": d => ({ type: 'UNKNOWN', text: "MPE Score" })},
    {"name": "IgnoredRequirement$subexpression$5", "symbols": [(lexer.has("DEC") ? {type: "DEC"} : DEC)]},
    {"name": "IgnoredRequirement$subexpression$5", "symbols": [(lexer.has("SBC") ? {type: "SBC"} : SBC)]},
    {"name": "IgnoredRequirement", "symbols": ["IgnoredRequirement$subexpression$5", "_", (lexer.has("WORD") ? {type: "WORD"} : WORD)], "postprocess": d => ({ type: 'UNKNOWN', text: "GenEd Requirement" })},
    {"name": "IgnoredRequirement", "symbols": [(lexer.has("satisfaction") ? {type: "satisfaction"} : satisfaction), "_", (lexer.has("of") ? {type: "of"} : of), "_", (lexer.has("entry") ? {type: "entry"} : entry), "_", (lexer.has("skill") ? {type: "skill"} : skill)], "postprocess": d => ({ type: 'UNKNOWN', text: "Entry Skill Requirement" })},
    {"name": "IgnoredRequirement", "symbols": [(lexer.has("Any") ? {type: "Any"} : Any), "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER), "_", (lexer.has("level") ? {type: "level"} : level), "_", (lexer.has("course") ? {type: "course"} : course)], "postprocess": d => ({ type: 'UNKNOWN', text: "Any Level Course" })},
    {"name": "IgnoredRequirement$subexpression$6", "symbols": [(lexer.has("major") ? {type: "major"} : major)]},
    {"name": "IgnoredRequirement$subexpression$6", "symbols": [(lexer.has("minor") ? {type: "minor"} : minor)]},
    {"name": "IgnoredRequirement$subexpression$6", "symbols": [(lexer.has("standing") ? {type: "standing"} : standing)]},
    {"name": "IgnoredRequirement$subexpression$6", "symbols": [(lexer.has("status") ? {type: "status"} : status)]},
    {"name": "IgnoredRequirement$subexpression$6", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)]},
    {"name": "IgnoredRequirement", "symbols": ["IgnoredRequirement$subexpression$6"], "postprocess": d => ({ type: 'UNKNOWN', text: d[0][0].value })},
    {"name": "UnknownPhrase", "symbols": [(lexer.has("UNKNOWN_PHRASE") ? {type: "UNKNOWN_PHRASE"} : UNKNOWN_PHRASE)], "postprocess": d => ({ type: 'UNKNOWN', text: d[0].value })},
    {"name": "_$ebnf$1", "symbols": []},
    {"name": "_$ebnf$1", "symbols": ["_$ebnf$1", (lexer.has("WS") ? {type: "WS"} : WS)], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "_", "symbols": ["_$ebnf$1"], "postprocess": () => null}
  ],
  ParserStart: "Main",
};

export default grammar;
