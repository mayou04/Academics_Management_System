const moo = require("moo");

const lexer = moo.compile({
  // ========== WHITESPACE ==========
  WS: /[ \t]+/, // Spaces and tabs
  NL: { match: /\n/, lineBreaks: true }, // Newlines (with line break tracking)

  // ========== KEYWORDS ==========
  // Case-insensitive patterns using character classes
  or: /\b[Oo][Rr]\b/, // "or", "Or", "OR", etc.
  and: /\b[Aa][Nn][Dd]\b/, // "and", "And", "AND", etc.
  in: /\b[Ii][Nn]\b/, // "in", "In", "IN", etc.
  higher: /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/, // "higher", "Higher", etc.
  major: /\b[Mm][Aa][Jj][Oo][Rr]\b/, // "major", "Major", etc.
  standing: /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/, // "standing", etc.

  // ========== PUNCTUATION ==========
  // These create the logical structure of prerequisites
  "(": "(", // Opening parenthesis for grouping
  ")": ")", // Closing parenthesis
  ",": ",", // Comma (acts as AND in most contexts)
  ";": ";", // Semicolon (acts as high-level AND)
  "/": "/", // Slash (acts as AND, common in course lists)
  ":": ":", // Colon (for grade requirements)

  // ========== SPECIFIC TOKENS ==========
  // Order matters! More specific patterns first, then general ones.

  // Full course codes like "CSE 373", "MATH 126" - exactly 3 letters + space + 3 digits + optional letter
  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,

  // Course numbers like "122", "124", "373" (for slash notation)
  NUMBER: /\d{3}[A-Za-z]?/,

  // GRADE token with lookahead to ensure it's part of a grade requirement
  GRADE: {
    match: /[A-DF](?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: (s) => s.toUpperCase(), // Normalize to uppercase
  },

  // Major codes like "CSE", "ISE", "DAS" - exactly 3 letters before "major"
  MAJOR_CODE: /[A-Za-z]{3}(?=\s+[Mm][Aa][Jj][Oo][Rr]|\s*,|\s+[Oo][Rr])/,

  // Standing codes like "U2", "U3", "U4" before "standing"
  STANDING_CODE:
    /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  // ========== UNKNOWN PHRASES ==========
  // This captures anything that contains certain keywords indicating it needs manual review
  // Keywords suggest human interpretation needed or non-course-based requirements
  UNKNOWN_PHRASE: {
    match:
      /[A-Za-z][A-Za-z0-9\s,.-]*(?:equivalent|proficiency|permission|instructor|department|advisor|approval|consent|completion|satisfactory|requirement|knowledge|sufficient|level|placement|examination|exam|standing|major|minor|credit|semester|year|gpa|grade)[A-Za-z0-9\s,.-]*/,
    value: (s) => s.trim(),
  },

  // ========== CATCH-ALL ==========
  // Any single character that doesn't match above patterns
  // This prevents the lexer from crashing on unexpected input
  UNEXPECTED: /./,
});

function testLexer(input) {
  console.log(`\n📝 Input: "${input}"`);
  console.log("─".repeat(50));

  lexer.reset(input);

  let token;
  let tokens = [];
  while ((token = lexer.next())) {
    tokens.push(`${token.type}: "${token.value}"`);
  }
  console.log(`Lexer Output: ${tokens.join("\n")}`);
}

testLexer("C or higher in CSE 214");
testLexer("C or higher: CSE 214");
testLexer("C or higher in CSE 214; CSE major");
