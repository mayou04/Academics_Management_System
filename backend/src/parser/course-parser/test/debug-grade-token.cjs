// Test GRADE token matching
const moo = require("moo");

// Test different GRADE patterns
const testPatterns = [
  // Original
  /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr])/,

  // With lookahead for more context
  /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s+[Ii][Nn])/,

  // With colon variant too
  /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
];

function testGradePattern(pattern, input) {
  console.log(`\n🔍 Pattern: ${pattern}`);
  console.log(`📝 Input: "${input}"`);

  const lexer = moo.compile({
    WS: /[ \t]+/,
    GRADE: {
      match: pattern,
      value: (s) => s.toUpperCase(),
    },
    WORD: /[A-Za-z]+/,
    UNEXPECTED: /./,
  });

  lexer.reset(input);
  let token;
  let tokens = [];

  while ((token = lexer.next()) !== undefined) {
    tokens.push(`${token.type}: "${token.value}"`);
  }

  console.log(`🎯 Tokens: ${tokens.join(", ")}`);
}

const testInputs = [
  "C or higher in CSE 214",
  "C or higher: CSE 214",
  "C or higher in CSE 214; CSE major",
];

for (const pattern of testPatterns) {
  console.log(`\n${"═".repeat(60)}`);
  console.log(`Testing pattern: ${pattern}`);
  console.log(`${"═".repeat(60)}`);

  for (const input of testInputs) {
    testGradePattern(pattern, input);
  }
}
