// Debug the "in" token specifically
const moo = require("moo");

// Test if the "in" token is being matched correctly
const lexer = moo.compile({
  WS: /[ \t]+/,
  or: /\b[Oo][Rr]\b/,
  higher: /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  in: /\b[Ii][Nn]\b/,
  GRADE: {
    match: /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: (s) => s.toUpperCase(),
  },
  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,
  WORD: /[A-Za-z]+/,
  NUMBER: /\d+/,
  UNEXPECTED: /./,
});

function debugTokens(input) {
  console.log(`\n🔍 Tokenizing: "${input}"`);
  console.log("─".repeat(40));

  lexer.reset(input);
  let token;
  const tokens = [];

  while ((token = lexer.next()) !== undefined) {
    tokens.push(`${token.type}: "${token.value}"`);
    console.log(`${token.type}: "${token.value}"`);
  }
}

debugTokens("C or higher in CSE 114");
debugTokens("C or higher: CSE 114");
