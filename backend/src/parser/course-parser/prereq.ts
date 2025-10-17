// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
// Bypasses TS6133. Allow declared but unused functions.
// @ts-ignore
function id(d: any[]): any { return d[0]; }
declare var or: any;
declare var and: any;
declare var COURSE_CODE: any;
declare var NUMBER: any;
declare var GRADE: any;
declare var higher: any;
declare var IN_KW: any;
declare var MAJOR_CODE: any;
declare var STANDING_CODE: any;
declare var UNKNOWN_PHRASE: any;
declare var WS: any;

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


const moo = require("moo");

const lexer = moo.compile({
  // ========== WHITESPACE ==========
  WS:      /[ \t]+/,                    // Spaces and tabs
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

  // ========== SPECIFIC TOKENS ==========
  // Order matters! More specific patterns first, then general ones.

  // Full course codes like "CSE 373", "MATH 126" - exactly 3 letters + space + 3 digits + optional letter
  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  // Course numbers like "122", "124", "373" (for slash notation)
  NUMBER: /\d{3}[A-Za-z]?/,

  // GRADE token with lookahead to ensure it's part of a grade requirement
  GRADE: {
    match: /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: s => s.toUpperCase()          // Normalize to uppercase
  },

  // Major codes like "CSE", "ISE", "DAS" - exactly 3 letters before "major"
  MAJOR_CODE: /[A-Za-z]{3}(?=\s+[Mm][Aa][Jj][Oo][Rr]|\s*,|\s+[Oo][Rr])/,

  // Standing codes like "U2", "U3", "U4" before "standing"
  STANDING_CODE: /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  // ========== UNKNOWN PHRASES ==========
  // This captures anything that contains certain keywords indicating it needs manual review
  // Keywords suggest human interpretation needed or non-course-based requirements
  UNKNOWN_PHRASE: {
    match: /[A-Za-z][A-Za-z0-9\s,.-]*(?:equivalent|proficiency|permission|instructor|department|advisor|approval|consent|completion|satisfactory|requirement|knowledge|sufficient|level|placement|examination|exam|standing|major|minor|credit|semester|year|gpa|grade)[A-Za-z0-9\s,.-]*/,
    value: s => s.trim()
  },

  // ========== CATCH-ALL ==========
  // Any single character that doesn't match above patterns
  // This prevents the lexer from crashing on unexpected input
  UNEXPECTED: /./,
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
    {"name": "Main", "symbols": ["_", "SemicolonExpr", "_"], "postprocess": 
        d => deepFlatten(d[1])
        },
    {"name": "SemicolonExpr$ebnf$1", "symbols": []},
    {"name": "SemicolonExpr$ebnf$1$subexpression$1", "symbols": ["_", {"literal":";"}, "_", "OrExpr"]},
    {"name": "SemicolonExpr$ebnf$1", "symbols": ["SemicolonExpr$ebnf$1", "SemicolonExpr$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "SemicolonExpr", "symbols": ["OrExpr", "SemicolonExpr$ebnf$1"], "postprocess": 
        d => buildChain('AND', d[0], d[1])
        },
    {"name": "OrExpr$ebnf$1", "symbols": []},
    {"name": "OrExpr$ebnf$1$subexpression$1$ebnf$1$subexpression$1", "symbols": [{"literal":","}, "_"]},
    {"name": "OrExpr$ebnf$1$subexpression$1$ebnf$1", "symbols": ["OrExpr$ebnf$1$subexpression$1$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "OrExpr$ebnf$1$subexpression$1$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "OrExpr$ebnf$1$subexpression$1", "symbols": ["_", "OrExpr$ebnf$1$subexpression$1$ebnf$1", (lexer.has("or") ? {type: "or"} : or), "_", "AndExpr"]},
    {"name": "OrExpr$ebnf$1", "symbols": ["OrExpr$ebnf$1", "OrExpr$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "OrExpr", "symbols": ["AndExpr", "OrExpr$ebnf$1"], "postprocess": 
        d => buildChain('OR', d[0], d[1])
        },
    {"name": "AndExpr$ebnf$1", "symbols": []},
    {"name": "AndExpr$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("and") ? {type: "and"} : and)]},
    {"name": "AndExpr$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":"/"}]},
    {"name": "AndExpr$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "AndExpr$ebnf$1$subexpression$1", "symbols": ["_", "AndExpr$ebnf$1$subexpression$1$subexpression$1", "_", "Term"]},
    {"name": "AndExpr$ebnf$1", "symbols": ["AndExpr$ebnf$1", "AndExpr$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "AndExpr", "symbols": ["Term", "AndExpr$ebnf$1"], "postprocess": 
        d => buildChain('AND', d[0], d[1])
        },
    {"name": "Term", "symbols": ["Course"]},
    {"name": "Term", "symbols": ["SlashNotation"]},
    {"name": "Term", "symbols": ["Group"]},
    {"name": "Term", "symbols": ["GradeRequirement"]},
    {"name": "Term", "symbols": ["GradeRequirementColon"]},
    {"name": "Term", "symbols": ["MajorRequirement"]},
    {"name": "Term", "symbols": ["StandingRequirement"]},
    {"name": "Term", "symbols": ["UnknownPhrase"]},
    {"name": "Course", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)], "postprocess": 
        d => createCourseNode(d[0])
        },
    {"name": "SlashNotation$ebnf$1$subexpression$1", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1$subexpression$1"]},
    {"name": "SlashNotation$ebnf$1$subexpression$2", "symbols": [{"literal":"/"}, (lexer.has("NUMBER") ? {type: "NUMBER"} : NUMBER)]},
    {"name": "SlashNotation$ebnf$1", "symbols": ["SlashNotation$ebnf$1", "SlashNotation$ebnf$1$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "SlashNotation", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE), "SlashNotation$ebnf$1"], "postprocess": 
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
        },
    {"name": "Group", "symbols": [{"literal":"("}, "_", "SemicolonExpr", "_", {"literal":")"}], "postprocess": 
        d => d[2]
        },
    {"name": "GradeRequirement", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", (lexer.has("or") ? {type: "or"} : or), "_", (lexer.has("higher") ? {type: "higher"} : higher), "_", (lexer.has("IN_KW") ? {type: "IN_KW"} : IN_KW), "_", "CourseList"], "postprocess": 
        d => {
          const grade = d[0].value || d[0].text || d[0];
          const courseList = d[8];
        
          // Helper function to apply grade to all courses recursively
          function applyGradeToAllCourses(node) {
            if (node.type === 'COURSE') {
              return createConstraintNode(grade, node);
            }
            if (node.type === 'AND' || node.type === 'OR') {
              return createLogicalNode(node.type, node.children.map(applyGradeToAllCourses));
            }
            return node;
          }
        
          console.log(courseList);
          return applyGradeToAllCourses(courseList);
        }
        },
    {"name": "GradeRequirementColon", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", (lexer.has("or") ? {type: "or"} : or), "_", (lexer.has("higher") ? {type: "higher"} : higher), "_", {"literal":":"}, "_", "CourseList"], "postprocess": 
        d => {
          const grade = d[0].value || d[0].text || d[0];
          const courseList = d[8];
        
          // Helper function to apply grade to all courses recursively
          function applyGradeToAllCourses(node) {
            if (node.type === 'COURSE') {
              return createConstraintNode(grade, node);
            }
            if (node.type === 'AND' || node.type === 'OR') {
              return createLogicalNode(node.type, node.children.map(applyGradeToAllCourses));
            }
            return node;
          }
        
          console.log(courseList);
          return applyGradeToAllCourses(courseList);
        }
        },
    {"name": "CourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "CourseList$ebnf$1$subexpression$1$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "CourseList$ebnf$1$subexpression$1", "symbols": ["_", "CourseList$ebnf$1$subexpression$1$subexpression$1", "_", "Course"]},
    {"name": "CourseList$ebnf$1", "symbols": ["CourseList$ebnf$1$subexpression$1"]},
    {"name": "CourseList$ebnf$1$subexpression$2$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "CourseList$ebnf$1$subexpression$2$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or)]},
    {"name": "CourseList$ebnf$1$subexpression$2", "symbols": ["_", "CourseList$ebnf$1$subexpression$2$subexpression$1", "_", "Course"]},
    {"name": "CourseList$ebnf$1", "symbols": ["CourseList$ebnf$1", "CourseList$ebnf$1$subexpression$2"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "CourseList", "symbols": ["Course", "CourseList$ebnf$1", "CourseListEnd"], "postprocess": 
        d => {
          if (!d[1] || d[1].length === 0) return d[0];
        
          // Check if we have any "or" operators
          const hasOr = d[1].some(item => {
            const op = item[1];
            return (op && ((op.text && op.text.toLowerCase() === 'or') ||
                           (op.value && op.value.toLowerCase() === 'or') ||
                           (typeof op === 'string' && op.toLowerCase() === 'or')));
          });
        
          const operator = hasOr ? 'OR' : 'AND';
          return buildChain(operator, d[0], d[1]);
        }
        },
    {"name": "CourseList", "symbols": ["Course", "CourseListEnd"], "postprocess": 
        d => {
            const secondCourse = d[1];
            const firstCourse = d[0];
        
            return createLogicalNode(secondCourse.type, [createCourseNode(firstCourse),
              secondCourse.child])
        }
        },
    {"name": "CourseList", "symbols": ["Course"], "postprocess": [course] => createCourseNode(course)},
    {"name": "CourseListEnd$ebnf$1", "symbols": []},
    {"name": "CourseListEnd$ebnf$1$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "CourseListEnd$ebnf$1", "symbols": ["CourseListEnd$ebnf$1", "CourseListEnd$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "CourseListEnd", "symbols": ["CourseListEnd$ebnf$1", "_", (lexer.has("or") ? {type: "or"} : or), "_", "Course"], "postprocess": 
        d => {
          const course = d[4];
        
          // Only the ending of the node can tell me what the commas mean. They can mean and/or.
          return {
            type: 'OR',
            child: createCourseNode(course),
          }
        }
        },
    {"name": "MajorRequirement$subexpression$1", "symbols": [/[mM]/, /[aA]/, /[jJ]/, /[oO]/, /[rR]/], "postprocess": function(d) {return d.join(""); }},
    {"name": "MajorRequirement", "symbols": ["MajorList", "_", "MajorRequirement$subexpression$1"], "postprocess": 
        d => ({ type: 'MAJOR_REQUIREMENT', majors: d[0] })
        },
    {"name": "MajorList$ebnf$1", "symbols": []},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$1$subexpression$1", "symbols": [{"literal":","}, "_"]},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$1", "symbols": ["MajorList$ebnf$1$subexpression$1$ebnf$1$subexpression$1"], "postprocess": id},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$1", "symbols": [], "postprocess": () => null},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$2$subexpression$1", "symbols": [(lexer.has("or") ? {type: "or"} : or), "_"]},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$2", "symbols": ["MajorList$ebnf$1$subexpression$1$ebnf$2$subexpression$1"], "postprocess": id},
    {"name": "MajorList$ebnf$1$subexpression$1$ebnf$2", "symbols": [], "postprocess": () => null},
    {"name": "MajorList$ebnf$1$subexpression$1", "symbols": ["_", "MajorList$ebnf$1$subexpression$1$ebnf$1", "MajorList$ebnf$1$subexpression$1$ebnf$2", (lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE)]},
    {"name": "MajorList$ebnf$1", "symbols": ["MajorList$ebnf$1", "MajorList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "MajorList", "symbols": [(lexer.has("MAJOR_CODE") ? {type: "MAJOR_CODE"} : MAJOR_CODE), "MajorList$ebnf$1"], "postprocess": 
        d => {
          const first = d[0].value || d[0].text || d[0];
          if (!d[1] || d[1].length === 0) return [first];
        
          const rest = d[1].map(item => {
            // Find the MAJOR_CODE in the nested array structure
            const majorCode = item.find(subItem =>
              subItem && (subItem.type === 'MAJOR_CODE' ||
                         (typeof subItem === 'object' && (subItem.value || subItem.text)))
            );
            return majorCode ? (majorCode.value || majorCode.text || majorCode) : null;
          }).filter(Boolean);
        
          return [first, ...rest];
        }
        },
    {"name": "StandingRequirement$subexpression$1", "symbols": [/[sS]/, /[tT]/, /[aA]/, /[nN]/, /[dD]/, /[iI]/, /[nN]/, /[gG]/], "postprocess": function(d) {return d.join(""); }},
    {"name": "StandingRequirement", "symbols": ["StandingList", "_", "StandingRequirement$subexpression$1"], "postprocess": 
        d => ({ type: 'STANDING_REQUIREMENT', standings: d[0], ignored: true })
        },
    {"name": "StandingList$ebnf$1", "symbols": []},
    {"name": "StandingList$ebnf$1$subexpression$1", "symbols": ["_", (lexer.has("or") ? {type: "or"} : or), "_", (lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE)]},
    {"name": "StandingList$ebnf$1", "symbols": ["StandingList$ebnf$1", "StandingList$ebnf$1$subexpression$1"], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "StandingList", "symbols": [(lexer.has("STANDING_CODE") ? {type: "STANDING_CODE"} : STANDING_CODE), "StandingList$ebnf$1"], "postprocess": 
        d => {
          const first = d[0].value || d[0].text || d[0];
          if (!d[1] || d[1].length === 0) return [first];
        
          const rest = d[1].map(item => {
            const standingCode = item[3]; // The STANDING_CODE after "or"
            return standingCode ? (standingCode.value || standingCode.text || standingCode) : null;
          }).filter(Boolean);
        
          return [first, ...rest];
        }
        },
    {"name": "UnknownPhrase", "symbols": [(lexer.has("UNKNOWN_PHRASE") ? {type: "UNKNOWN_PHRASE"} : UNKNOWN_PHRASE)], "postprocess": 
        d => ({ type: 'UNKNOWN', text: d[0].text || d[0].value || d[0] })
        },
    {"name": "_$ebnf$1", "symbols": []},
    {"name": "_$ebnf$1", "symbols": ["_$ebnf$1", (lexer.has("WS") ? {type: "WS"} : WS)], "postprocess": (d) => d[0].concat([d[1]])},
    {"name": "_", "symbols": ["_$ebnf$1"], "postprocess": 
        () => null
        }
  ],
  ParserStart: "Main",
};

export default grammar;
