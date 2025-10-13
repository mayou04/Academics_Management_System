// Generated automatically by nearley, version 2.20.1
// http://github.com/Hardmath123/nearley
(function () {
function id(x) { return x[0]; }

  const { toAST } = require('./prereq-postprocess.cjs');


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
var grammar = {
    Lexer: lexer,
    ParserRules: [
    {"name": "Main", "symbols": ["_", "Expr", "_"], "postprocess": (d) => { const { deepFlatten } = require('./prereq-postprocess.cjs'); return deepFlatten(d[1]); }},
    {"name": "Expr", "symbols": ["AndExpr"]},
    {"name": "Expr", "symbols": ["Expr", "_", {"literal":"or"}, "_", "AndExpr"], "postprocess": (d) => toAST('OR', [d[0], d[4]])},
    {"name": "AndExpr", "symbols": ["Term"]},
    {"name": "AndExpr$subexpression$1", "symbols": [{"literal":"and"}]},
    {"name": "AndExpr$subexpression$1", "symbols": [{"literal":","}]},
    {"name": "AndExpr$subexpression$1", "symbols": [{"literal":";"}]},
    {"name": "AndExpr", "symbols": ["AndExpr", "_", "AndExpr$subexpression$1", "_", "Term"], "postprocess": (d) => toAST('AND', [d[0], d[4]])},
    {"name": "Term", "symbols": ["Course"]},
    {"name": "Term", "symbols": ["Group"]},
    {"name": "Term", "symbols": ["GradeRequirement"]},
    {"name": "Term", "symbols": ["SpecialRequirement"]},
    {"name": "Course", "symbols": [(lexer.has("COURSE_CODE") ? {type: "COURSE_CODE"} : COURSE_CODE)], "postprocess": (d) => toAST('COURSE', d[0])},
    {"name": "Group", "symbols": [{"literal":"("}, "_", "Expr", "_", {"literal":")"}], "postprocess": (d) => d[2]},
    {"name": "SpecialRequirement", "symbols": [(lexer.has("MAJOR_REQ") ? {type: "MAJOR_REQ"} : MAJOR_REQ)], "postprocess": (d) => toAST('MAJOR', d[0])},
    {"name": "SpecialRequirement", "symbols": [(lexer.has("PERMISSION_REQ") ? {type: "PERMISSION_REQ"} : PERMISSION_REQ)], "postprocess": (d) => toAST('PERMISSION', d[0])},
    {"name": "SpecialRequirement", "symbols": [(lexer.has("STANDING_REQ") ? {type: "STANDING_REQ"} : STANDING_REQ)], "postprocess": (d) => toAST('STANDING', d[0])},
    {"name": "SpecialRequirement", "symbols": [(lexer.has("PLACEMENT_REQ") ? {type: "PLACEMENT_REQ"} : PLACEMENT_REQ)], "postprocess": (d) => toAST('PLACEMENT', d[0])},
    {"name": "GradeRequirement", "symbols": [(lexer.has("GRADE") ? {type: "GRADE"} : GRADE), "_", {"literal":"or"}, "_", {"literal":"higher"}, "_", {"literal":"in"}, "_", "Term"], "postprocess": (d) => toAST('CONSTRAINT', d[8], { grade: d[0].value || d[0].text || d[0] })},
    {"name": "_$ebnf$1", "symbols": []},
    {"name": "_$ebnf$1", "symbols": ["_$ebnf$1", (lexer.has("WS") ? {type: "WS"} : WS)], "postprocess": function arrpush(d) {return d[0].concat([d[1]]);}},
    {"name": "_", "symbols": ["_$ebnf$1"], "postprocess": () => null}
]
  , ParserStart: "Main"
}
if (typeof module !== 'undefined'&& typeof module.exports !== 'undefined') {
   module.exports = grammar;
} else {
   window.grammar = grammar;
}
})();
