// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
// Bypasses TS6133. Allow declared but unused functions.
// @ts-ignore
function id(d: any[]): any { return d[0]; }
declare var and: any;
declare var or: any;
declare var NOISE_PHRASE: any;
declare var COREQ_KW: any;
declare var NUMBER: any;
declare var GRADE: any;
declare var OR_HIGHER: any;
declare var OR_BETTER: any;
declare var IN_KW: any;
declare var major: any;
declare var minor: any;
declare var MAJOR_CODE: any;
declare var standing: any;
declare var status: any;
declare var STANDING_CODE: any;
declare var COURSE_CODE: any;
declare var WORD: any;
declare var URL: any;
declare var higher: any;
declare var better: any;
declare var UNKNOWN_CHAR: any;
declare var WS: any;

  import {
    createLogicalNode,
    createCourseNode,
    createConstraintNode,
    createAttributeNode,
    createQueryNode,
    deepFlatten,
  } from "./parser.service";

  // --- HELPER: Safe Token Accessor ---
  const getVal = (d: any) => {
    if (!d) return null;
    if (Array.isArray(d) && d.length > 0) return getVal(d[0]);
    if (d && d.value) return d.value;
    if (d && d.text) return d.text;
    return d;
  };

  // --- HELPER: Logic Processor with Department Back-filling ---
  // Handles: "CHE 332 or 326" -> CHE 326
  function processGradeChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;

    // Attempt to extract department from head if it is a course node
    let lastDept = null;
    if (head && head.type === 'COURSE' && head.courseId) {
        lastDept = head.courseId.split(' ')[0];
    }

    const items = [head];
    const ops = [];

    for (const t of tail) {
      const opToken = t[1];
      let item = getVal(t[3]);

      // If item is just a number (e.g. "326") and we have a dept, convert to CourseNode
      if (typeof item === 'string' && /^\d+$/.test(item) && lastDept) {
          item = createCourseNode(`${lastDept} ${item}`);
      }

      // Update department for next iteration if current item is a course
      if (item && item.type === 'COURSE' && item.courseId) {
         lastDept = item.courseId.split(' ')[0];
      }

      let type = 'comma';
      if (opToken) {
         const raw = getVal(opToken);
         if (raw === ',' || raw === ';') type = 'and';
         if (raw && /or/i.test(raw)) type = 'or';
         if (raw && /and/i.test(raw)) type = 'and';
      }
      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    let res;
    if (hasOr) res = createLogicalNode('OR', items);
    else res = createLogicalNode('AND', items);
    
    return res;
  }

  // --- STANDARD LOGIC PROCESSOR ---
  function processChain(head: any, tail: any[]) {
    if (!tail || tail.length === 0) return head;
    const items = [head];
    const ops = [];

    for (const t of tail) {
      const opToken = t[1];
      const item = t[3];
      let type = 'comma';

      if (opToken) {
         const raw = getVal(opToken);
         if (raw === ',' || raw === ';') type = 'and';
         if (raw && /or/i.test(raw)) type = 'or';
         if (raw && /and/i.test(raw)) type = 'and';
      }

      ops.push(type);
      items.push(item);
    }

    const hasOr = ops.some(o => o === 'or');
    if (hasOr) return createLogicalNode('OR', items);
    return createLogicalNode('AND', items);
  }


import moo from "moo";

const lexer = moo.compile({
  WS:      /[ \t\u00A0]+/,

  URL:     /https?:\/\/[^\s]+/,

  // 1. LOGIC OPERATORS
  "OR_HIGHER": { match: /\b[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\b/, value: s => "OR_HIGHER" },
  "OR_BETTER": { match: /\b[Oo][Rr]\s+[Bb][Ee][Tt][Tt][Ee][Rr]\b/, value: s => "OR_BETTER" },
  "or":        /\b[Oo][Rr]\b/,
  "and":       /\b[Aa][Nn][Dd]\b/,
  ",":         ",",
  ";":         ";",
  "(":         "(",
  ")":         ")",
  "/":         "/",

  // 2. NOISE PHRASES
  NOISE_PHRASE: /[Oo]ne [Oo]f [Tt]he [Ff]ollowing|[Tt]wo [Oo]f [Tt]he [Ff]ollowing|[Aa]ny [Oo]ne [Oo]f [Tt]he [Ff]ollowing|[Tt]he [Ff]ollowing/,
  COREQ_KW:    /\b[Cc]orequisite:?|\b[Cc]o-requisite:?/,

  // 3. STRICT KEYWORDS
  "better":    /\b[Bb][Ee][Tt][Tt][Ee][Rr]\b/,
  "higher":    /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "IN_KW":     /\b[Ii][Nn]\b/,
  "major":     /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "minor":     /\b[Mm][Ii][Nn][Oo][Rr]\b/,
  "standing":  /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,
  "status":    /\b[Ss][Tt][Aa][Tt][Uu][Ss]\b/,

  // 4. DATA TOKENS
  COURSE_CODE: /[A-Z]{3}\s+\d{3}[A-Z]?/,
  GRADE:       { match: /\b[A-DF][+-]?\b/, value: x => x.toUpperCase() },
  MAJOR_CODE:  /\b[A-Z]{3}\b/,
  STANDING_CODE: /\b[Uu][1-4]\b/,

  // 5. GENERIC WORDS
  NUMBER:      { match: /[0-9]+/, value: s => s },
  WORD:        { match: /[a-zA-Z_]+/, value: s => s },

  // 6. SYMBOLS
  UNKNOWN_CHAR: { match: /[^,;()\/ \t\u00A0\n\r]+/, value: s => s },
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
    {"name": "Main", "symbols": ["_", "SemicolonExpr", "_"], "postprocess": d => d[1]},
    {"name": "SemicolonExpr$ebnf$1$subexpression$1", "symbols": [(lexer.has("and") ? {type: "and"} : and)]},
    {"name": "SemicolonExpr$ebnf$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "SemicolonExpr$ebnf$1", "symbols": ["SemicolonExpr$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "SemicolonExpr$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "SemicolonExpr", "symbols": ["ChainExpr", "_", {"literal":";"}, "_", "SemicolonExpr$ebnf$1", "_", "SemicolonExpr"], "postprocess": d => createLogicalNode('AND', [d[0], d[6]])},
    {"name": "SemicolonExpr", "symbols": ["ChainExpr"], "postprocess": d => d[0]},
    {"name": "ChainExpr$ebnf$1", "symbols": ["PreNoise"], "postprocess": id},
    {"name": "ChainExpr$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "ChainExpr$ebnf$2", "symbols": []},
    {"name": "ChainExpr$ebnf$2$subexpression$1", "symbols": ["_", "Separator", "_", "Atom"]},
    {"name": "ChainExpr$ebnf$2", "symbols": ["ChainExpr$ebnf$2", "ChainExpr$ebnf$2$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "ChainExpr$ebnf$3", "symbols": ["PostNoise"], "postprocess": id},
    {"name": "ChainExpr$ebnf$3", "symbols": [], "postprocess": () => null},
    {"name": "ChainExpr", "symbols": ["ChainExpr$ebnf$1", "Atom", "ChainExpr$ebnf$2", "ChainExpr$ebnf$3"], "postprocess": 
        d => processChain(d[1], d[2])
        },
    {"name": "PreNoise$subexpression$1", "symbols": [(lexer.has("NOISE_PHRASE") ? {type: "NOISE_PHRASE"} : NOISE_PHRASE)]},
    {"name": "PreNoise$subexpression$1", "symbols": [(lexer.has("COREQ_KW") ? {type: "COREQ_KW"} : COREQ_KW)]},
    {"name": "PreNoise$subexpression$2", "symbols": [{"literal":":"}]},
    {"name": "PreNoise$subexpression$2", "symbols": ["_"]},
    {"name": "PreNoise", "symbols": ["PreNoise$subexpression$1", "_", "PreNoise$subexpression$2", "_"], "postprocess": () => null},
    {"name": "PostNoise", "symbols": ["_", {"literal":"."}], "postprocess": () => null},
    {"name": "Separator", "symbols": [{"literal":","}], "postprocess": d => ({ type: 'comma', value: ',' })},
    {"name": "Separator", "symbols": [(lexer.has("and") ? {type: "and"} : and)], "postprocess": d => ({ type: 'and', value: 'and' })},
    {"name": "Separator", "symbols": [(lexer.has("or") ? {type: "or"} : or)], "postprocess": d => ({ type: 'or', value: 'or' })},
    {"name": "Separator", "symbols": [{"literal":","}, "_", (lexer.has("and") ? {type: "and"} : and)], "postprocess": d => ({ type: 'and', value: 'and' })},
    {"name": "Separator", "symbols": [{"literal":","}, "_", (lexer.has("or") ? {type: "or"} : or)], "postprocess": d => ({ type: 'or', value: 'or' })},
    {"name": "Separator", "symbols": [{"literal":"/"}], "postprocess": d => ({ type: 'or', value: 'or' })},
    {"name": "Atom", "symbols": [{"literal":"("}, "_", "SemicolonExpr", "_", {"literal":")"}], "postprocess": d => d[2]},
    {"name": "Atom", "symbols": ["StandingRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["PlacementRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["GradeRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["MajorRequirement"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["SlashNotation"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["CourseOrHigher"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["Course"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": ["Corequisite"], "postprocess": d => d[0]},
    {"name": "Atom", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)], "postprocess": d => createCourseNode(getVal(d[0]))},
    {"name": "Atom", "symbols": ["CatchAllText"], "postprocess": d => d[0]},
    {"name": "Corequisite", "symbols": [(lexer.has("COREQ_KW") ? {type: "COREQ_KW"} : COREQ_KW), "_", "Course"], "postprocess": 
        d => {
          const c = d[2];
          c.isCorequisite = true;
          return c;
        }
            },
    {"name": "GradeRequirement$subexpression$1", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER)]},
    {"name": "GradeRequirement$subexpression$1", "symbols": [(lexer.has("OR_BETTER") ? {type: "OR_BETTER"} : OR_BETTER)]},
    {"name": "GradeRequirement", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", "GradeRequirement$subexpression$1", "_", "GradeConnector", "_", "GradeCourseList"], "postprocess": 
        d => createConstraintNode(getVal(d[0]), d[6])
            },
    {"name": "GradeRequirement$subexpression$2", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER)]},
    {"name": "GradeRequirement$subexpression$2", "symbols": [(lexer.has("OR_BETTER") ? {type: "OR_BETTER"} : OR_BETTER)]},
    {"name": "GradeRequirement", "symbols": ["Course", "_", {"literal":"("}, "_", (lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", "GradeRequirement$subexpression$2", "_", {"literal":")"}], "postprocess": d => createConstraintNode(getVal(d[4]), d[0])},
    {"name": "GradeConnector", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)]},
    {"name": "GradeConnector", "symbols": [{"literal":":"}]},
    {"name": "GradeConnector", "symbols": [(lexer.has("NOISE_PHRASE") ? {type: "NOISE_PHRASE"} : NOISE_PHRASE)]},
    {"name": "GradeConnector", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW), "_", (lexer.has("NOISE_PHRASE") ? {type: "NOISE_PHRASE"} : NOISE_PHRASE)]},
    {"name": "GradeConnector", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW), "_", {"literal":":"}]},
    {"name": "GradeCourseList$subexpression$1", "symbols": ["Course"]},
    {"name": "GradeCourseList$subexpression$1", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "GradeCourseList$ebnf$1", "symbols": []},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("and") ? {type: "and"} : and)]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$2", "symbols": ["Course"]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1$subexpression$2", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "GradeCourseList$ebnf$1$subexpression$1", "symbols": ["_", "GradeCourseList$ebnf$1$subexpression$1$subexpression$1", "_", "GradeCourseList$ebnf$1$subexpression$1$subexpression$2"]},
    {"name": "GradeCourseList$ebnf$1", "symbols": ["GradeCourseList$ebnf$1", "GradeCourseList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "GradeCourseList", "symbols": ["GradeCourseList$subexpression$1", "GradeCourseList$ebnf$1"], "postprocess": 
        d => {
          const head = Array.isArray(d[0]) ? getVal(d[0]) : d[0];
          const tail = d[1];
          if (!tail || tail.length === 0) return head;
          return processGradeChain(head, tail);
        }
        },
    {"name": "PlacementRequirement$subexpression$1", "symbols": [{"literal":"Level"}]},
    {"name": "PlacementRequirement$subexpression$1", "symbols": [{"literal":"level"}]},
    {"name": "PlacementRequirement$ebnf$1$subexpression$1", "symbols": [{"literal":"+"}, "_"]},
    {"name": "PlacementRequirement$ebnf$1", "symbols": ["PlacementRequirement$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement$ebnf$2$subexpression$1", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER), "_"]},
    {"name": "PlacementRequirement$ebnf$2", "symbols": ["PlacementRequirement$ebnf$2$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$2", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement$subexpression$2", "symbols": [{"literal":"on"}]},
    {"name": "PlacementRequirement$subexpression$2", "symbols": [{"literal":"in"}]},
    {"name": "PlacementRequirement$ebnf$3$subexpression$1", "symbols": [{"literal":"the"}, "_"]},
    {"name": "PlacementRequirement$ebnf$3", "symbols": ["PlacementRequirement$ebnf$3$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$3", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement", "symbols": ["PlacementRequirement$subexpression$1", "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER), "_", "PlacementRequirement$ebnf$1", "PlacementRequirement$ebnf$2", "PlacementRequirement$subexpression$2", "_", "PlacementRequirement$ebnf$3", "CatchAllText"], "postprocess": () => null},
    {"name": "PlacementRequirement$subexpression$3", "symbols": [{"literal":"Placement"}]},
    {"name": "PlacementRequirement$subexpression$3", "symbols": [{"literal":"placement"}]},
    {"name": "PlacementRequirement$subexpression$4", "symbols": [{"literal":"Level"}]},
    {"name": "PlacementRequirement$subexpression$4", "symbols": [{"literal":"level"}]},
    {"name": "PlacementRequirement$ebnf$4$subexpression$1", "symbols": [{"literal":"+"}, "_"]},
    {"name": "PlacementRequirement$ebnf$4", "symbols": ["PlacementRequirement$ebnf$4$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$4", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement$ebnf$5$subexpression$1", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER), "_"]},
    {"name": "PlacementRequirement$ebnf$5", "symbols": ["PlacementRequirement$ebnf$5$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$5", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement$subexpression$5", "symbols": [{"literal":"on"}]},
    {"name": "PlacementRequirement$subexpression$5", "symbols": [{"literal":"in"}]},
    {"name": "PlacementRequirement$ebnf$6$subexpression$1", "symbols": [{"literal":"the"}, "_"]},
    {"name": "PlacementRequirement$ebnf$6", "symbols": ["PlacementRequirement$ebnf$6$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$6", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement", "symbols": ["PlacementRequirement$subexpression$3", "_", "PlacementRequirement$subexpression$4", "_", (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER), "_", "PlacementRequirement$ebnf$4", "PlacementRequirement$ebnf$5", "PlacementRequirement$subexpression$5", "_", "PlacementRequirement$ebnf$6", "CatchAllText"], "postprocess": () => null},
    {"name": "PlacementRequirement$subexpression$6", "symbols": [{"literal":"on"}]},
    {"name": "PlacementRequirement$subexpression$6", "symbols": [{"literal":"in"}]},
    {"name": "PlacementRequirement$ebnf$7$subexpression$1", "symbols": [{"literal":"the"}, "_"]},
    {"name": "PlacementRequirement$ebnf$7", "symbols": ["PlacementRequirement$ebnf$7$subexpression$1"], "postprocess": id},
    {"name": "PlacementRequirement$ebnf$7", "symbols": [], "postprocess": () => null},
    {"name": "PlacementRequirement", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER), "_", {"literal":"+"}, "_", "PlacementRequirement$subexpression$6", "_", "PlacementRequirement$ebnf$7", "CatchAllText"], "postprocess": () => null},
    {"name": "CourseOrHigher$subexpression$1", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER)]},
    {"name": "CourseOrHigher$subexpression$1", "symbols": [(lexer.has("OR_BETTER") ? {type: "OR_BETTER"} : OR_BETTER)]},
    {"name": "CourseOrHigher", "symbols": ["Course", "_", "CourseOrHigher$subexpression$1"], "postprocess": 
        d => {
          const course = d[0];
          const parts = course.courseId.split(" ");
          const dept = parts[0];
          const num = parseInt(parts[1], 10);
          return createQueryNode({
              department: dept,
              minNumber: num,
              minCount: 1
          });
        }
        },
    {"name": "MajorRequirement", "symbols": ["MajorList", "_", "MajorSuffix"], "postprocess": 
        d => {
          const majors = d[0];
          const type = d[2];
        
          if (type === "MAJOR" || type === "MINOR") {
              if (majors.length === 1) return createAttributeNode(type, majors[0]);
              return createLogicalNode("OR", majors.map((m: string) => createAttributeNode(type, m)));
          }
        
          // "Major or Minor" logic
          if (type === "MAJOR_OR_MINOR") {
              const nodes = majors.map((m: string) =>
                  createLogicalNode("OR", [
                      createAttributeNode("MAJOR", m),
                      createAttributeNode("MINOR", m)
                  ])
              );
              if (nodes.length === 1) return nodes[0];
              return createLogicalNode("OR", nodes);
          }
        }
        },
    {"name": "MajorSuffix$subexpression$1", "symbols": [(lexer.has("major") ? {type: "major"} : major)]},
    {"name": "MajorSuffix$subexpression$1", "symbols": [{"literal":"Program"}]},
    {"name": "MajorSuffix", "symbols": ["MajorSuffix$subexpression$1"], "postprocess": () => "MAJOR"},
    {"name": "MajorSuffix", "symbols": [(lexer.has("minor") ? {type: "minor"} : minor)], "postprocess": () => "MINOR"},
    {"name": "MajorSuffix", "symbols": [(lexer.has("major") ? {type: "major"} : major), "_", {"literal":"or"}, "_", (lexer.has("minor") ? {type: "minor"} : minor)], "postprocess": () => "MAJOR_OR_MINOR"},
    {"name": "MajorSuffix", "symbols": [(lexer.has("minor") ? {type: "minor"} : minor), "_", {"literal":"or"}, "_", (lexer.has("major") ? {type: "major"} : major)], "postprocess": () => "MAJOR_OR_MINOR"},
    {"name": "MajorList$ebnf$1", "symbols": []},
    {"name": "MajorList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "MajorList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "MajorList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":"/"}]},
    {"name": "MajorList$ebnf$1$subexpression$1", "symbols": ["_", "MajorList$ebnf$1$subexpression$1$subexpression$1", "_", (lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE)]},
    {"name": "MajorList$ebnf$1", "symbols": ["MajorList$ebnf$1", "MajorList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "MajorList", "symbols": [(lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE), "MajorList$ebnf$1"], "postprocess": 
        d => {
          const first = getVal(d[0]);
          const rest = d[1].map((r: any) => getVal(r[3]));
          return [first, ...rest];
        }
        },
    {"name": "StandingRequirement$ebnf$1$subexpression$1", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER), "_"]},
    {"name": "StandingRequirement$ebnf$1", "symbols": ["StandingRequirement$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "StandingRequirement$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "StandingRequirement$ebnf$2$subexpression$1", "symbols": [{"literal":"academic"}, "_"]},
    {"name": "StandingRequirement$ebnf$2", "symbols": ["StandingRequirement$ebnf$2$subexpression$1"], "postprocess": id},
    {"name": "StandingRequirement$ebnf$2", "symbols": [], "postprocess": () => null},
    {"name": "StandingRequirement$subexpression$1", "symbols": [(lexer.has("standing") ? {type: "standing"} : standing)]},
    {"name": "StandingRequirement$subexpression$1", "symbols": [(lexer.has("status") ? {type: "status"} : status)]},
    {"name": "StandingRequirement$ebnf$3$subexpression$1", "symbols": ["_", "CatchAllText"]},
    {"name": "StandingRequirement$ebnf$3", "symbols": ["StandingRequirement$ebnf$3$subexpression$1"], "postprocess": id},
    {"name": "StandingRequirement$ebnf$3", "symbols": [], "postprocess": () => null},
    {"name": "StandingRequirement", "symbols": ["StandingList", "_", "StandingRequirement$ebnf$1", "StandingRequirement$ebnf$2", "StandingRequirement$subexpression$1", "StandingRequirement$ebnf$3"], "postprocess": 
        d => {
          const codes = d[0];
          const unknownPhrase = d[4] ? d[4][1] : null;
        
          let standingResult;
          if (codes.length === 1) standingResult = createAttributeNode("STANDING", codes[0], ">=");
          else standingResult = createLogicalNode("OR", codes.map((c: string) => createAttributeNode("STANDING", c, "=")));
        
          if (unknownPhrase) {
              return createLogicalNode("AND", [standingResult, unknownPhrase]);
          }
          return standingResult;
        }
        },
    {"name": "StandingList$ebnf$1", "symbols": []},
    {"name": "StandingList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "StandingList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "StandingList$ebnf$1$subexpression$1", "symbols": ["_", "StandingList$ebnf$1$subexpression$1$subexpression$1", "_", (lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE)]},
    {"name": "StandingList$ebnf$1", "symbols": ["StandingList$ebnf$1", "StandingList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "StandingList", "symbols": [(lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE), "StandingList$ebnf$1"], "postprocess": 
        d => {
          const first = getVal(d[0]);
          const rest = d[1].map((r: any) => getVal(r[3]));
          return [first, ...rest];
        }
        },
    {"name": "SlashNotation$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)]},
    {"name": "SlashNotation$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1$subexpression$1", "symbols": ["_", {"literal":"/"}, "_", "SlashNotation$ebnf$1$subexpression$1$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1$subexpression$2$subexpression$1", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)]},
    {"name": "SlashNotation$ebnf$1$subexpression$2$subexpression$1", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1$subexpression$2", "symbols": ["_", {"literal":"/"}, "_", "SlashNotation$ebnf$1$subexpression$2$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1", "SlashNotation$ebnf$1$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "SlashNotation", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE), "SlashNotation$ebnf$1"], "postprocess": 
        d => {
          const firstFull = getVal(d[0]);
          const parts = firstFull.split(" ");
          const dept = parts[0];
          const rest = d[1].map((r: any) => {
              const val = getVal(r[3]);
              return /^\d+/.test(val) ? `${dept} ${val}` : val;
          });
          const courses = [firstFull, ...rest].map(c => createCourseNode(c));
          return createLogicalNode('OR', courses);
        }
        },
    {"name": "Course", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)], "postprocess": d => createCourseNode(getVal(d[0]))},
    {"name": "CatchAllText$ebnf$1", "symbols": []},
    {"name": "CatchAllText$ebnf$1$subexpression$1", "symbols": ["_", "NonLogicWord"]},
    {"name": "CatchAllText$ebnf$1", "symbols": ["CatchAllText$ebnf$1", "CatchAllText$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "CatchAllText", "symbols": ["NonLogicWord", "CatchAllText$ebnf$1"], "postprocess": 
        d => {
          const first = d[0];
          const rest = d[1].map((r: any) => r[1]).join(" ");
          const fullText = rest ? first + " " + rest : first;
          return { type: 'UNKNOWN', text: fullText.trim() };
        }
        },
    {"name": "NonLogicWord", "symbols": [(lexer.has("WORD") ? {type: "WORD"} : WORD)], "postprocess": d => getVal(d[0])},
    {"name": "NonLogicWord", "symbols": [(lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)], "postprocess": d => getVal(d[0])},
    {"name": "NonLogicWord", "symbols": [(lexer.has("URL") ? {type: "URL"} : URL)], "postprocess": d => "LINK"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("major") ? {type: "major"} : major)], "postprocess": d => "major"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("minor") ? {type: "minor"} : minor)], "postprocess": d => "minor"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("standing") ? {type: "standing"} : standing)], "postprocess": d => "standing"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("status") ? {type: "status"} : status)], "postprocess": d => "status"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("higher") ? {type: "higher"} : higher)], "postprocess": d => "higher"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("better") ? {type: "better"} : better)], "postprocess": d => "better"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("OR_HIGHER") ? {type: "OR_HIGHER"} : OR_HIGHER)], "postprocess": d => "or higher"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("OR_BETTER") ? {type: "OR_BETTER"} : OR_BETTER)], "postprocess": d => "or better"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW)], "postprocess": d => "in"},
    {"name": "NonLogicWord", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE)], "postprocess": d => getVal(d[0])},
    {"name": "NonLogicWord", "symbols": [(lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE)], "postprocess": d => getVal(d[0])},
    {"name": "NonLogicWord", "symbols": [(lexer.has("UNKNOWN_CHAR") ? {type: "UNKNOWN_CHAR"} : UNKNOWN_CHAR)], "postprocess": d => getVal(d[0])},
    {"name": "NonLogicWord", "symbols": [{"literal":":"}], "postprocess": d => ":"},
    {"name": "NonLogicWord", "symbols": [{"literal":"+"}], "postprocess": d => "+"},
    {"name": "NonLogicWord", "symbols": [{"literal":"-"}], "postprocess": d => "-"},
    {"name": "NonLogicWord", "symbols": [{"literal":"."}], "postprocess": d => "."},
    {"name": "NonLogicWord", "symbols": [{"literal":"("}], "postprocess": d => "("},
    {"name": "NonLogicWord", "symbols": [{"literal":")"}], "postprocess": d => ")"},
    {"name": "_$ebnf$1", "symbols": []},
    {"name": "_$ebnf$1", "symbols": ["_$ebnf$1", (lexer.has("WS") ? {type: "WS"} : WS)], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "_", "symbols": ["_$ebnf$1"], "postprocess": () => null}
  ],
  ParserStart: "Main",
};

export default grammar;
