// Debug OR token detection in grade course lists
const moo = require("moo");

// Copy the lexer definition from the grammar
const lexer = moo.compile({
  WS: /[ \t]+/,
  NL: { match: /\n/, lineBreaks: true },

  or: /\b[Oo][Rr]\b/,
  and: /\b[Aa][Nn][Dd]\b/,
  IN_KW: /\b[Ii][Nn]\b/,
  higher: /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  major: /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  standing: /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,

  "(": "(",
  ")": ")",
  ",": ",",
  ";": ";",
  "/": "/",
  ":": ":",

  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,
  NUMBER: /\d{3}[A-Za-z]?/,

  GRADE: {
    match:
      /[A-DF][+-]?(?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: (s) => s.toUpperCase(),
  },

  MAJOR_CODE: /[A-Za-z]{3}(?=\s+[Mm][Aa][Jj][Oo][Rr]|\s*,|\s+[Oo][Rr])/,
  STANDING_CODE:
    /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,

  UNKNOWN_PHRASE: {
    match:
      /[A-Za-z][A-Za-z0-9\s,.-]*(?:equivalent|proficiency|permission|instructor|department|advisor|approval|consent|completion|satisfactory|requirement|knowledge|sufficient|level|placement|examination|exam|standing|major|minor|credit|semester|year|gpa|grade)[A-Za-z0-9\s,.-]*/,
    value: (s) => s.trim(),
  },

  UNEXPECTED: /./,
});

function testOrTokens() {
  console.log("🔍 Testing OR token detection in grade requirements");
  console.log("=".repeat(60));

  const testInputs = ["CSE 214, CSE 216", "CSE 214 or CSE 260"];

  testInputs.forEach((input) => {
    console.log(`\n📝 Input: "${input}"`);
    console.log("─".repeat(40));

    lexer.reset(input);
    let token;
    const tokens = [];

    try {
      while ((token = lexer.next())) {
        tokens.push({
          type: token.type,
          value: token.value,
          text: token.text,
        });
      }

      console.log("✅ Tokens:");
      tokens.forEach((t, i) => {
        console.log(`  ${i + 1}. ${t.type}: "${t.value || t.text}"`);
      });

      // Simulate the continuation parsing logic
      console.log("\n🔍 Simulating continuation parsing:");
      const courseTokens = tokens.filter((t) => t.type === "COURSE_CODE");
      const operatorTokens = tokens.filter(
        (t) => t.type === "," || t.type === "or",
      );

      console.log(`  Courses found: ${courseTokens.length}`);
      console.log(
        `  Operators: ${operatorTokens.map((t) => t.type).join(", ")}`,
      );

      const hasOr = operatorTokens.some((op) => {
        return (
          op &&
          ((op.text && op.text.toLowerCase() === "or") ||
            (op.value && op.value.toLowerCase() === "or"))
        );
      });

      console.log(`  Contains OR: ${hasOr}`);
      console.log(`  Expected logical operator: ${hasOr ? "OR" : "AND"}`);
    } catch (error) {
      console.log(`❌ Tokenization error: ${error.message}`);
    }
  });
}

testOrTokens();
