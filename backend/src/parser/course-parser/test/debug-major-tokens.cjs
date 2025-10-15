// Debug MAJOR_CODE tokenization
const moo = require("moo");

// Copy the lexer definition from the grammar
const lexer = moo.compile({
  WS: /[ \t]+/,
  NL: { match: /\n/, lineBreaks: true },
  
  "or": /\b[Oo][Rr]\b/,
  "and": /\b[Aa][Nn][Dd]\b/,
  "IN_KW": /\b[Ii][Nn]\b/,
  "higher": /\b[Hh][Ii][Gg][Hh][Ee][Rr]\b/,
  "major": /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  "standing": /\b[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]\b/,

  "(": "(",
  ")": ")",
  ",": ",",
  ";": ";",
  "/": "/",
  ":": ":",

  COURSE_CODE: /[A-Za-z]{3}\s+\d{3}[A-Za-z]?/,
  NUMBER: /\d{3}[A-Za-z]?/,
  
  GRADE: {
    match: /[A-DF][+-]?(?=\s+[Oo][Rr]\s+[Hh][Ii][Gg][Hh][Ee][Rr]\s*(?:[Ii][Nn]|:))/,
    value: s => s.toUpperCase()
  },

  MAJOR_CODE: /[A-Za-z]{3}(?=\s+[Mm][Aa][Jj][Oo][Rr]|\s*,|\s+[Oo][Rr])/,
  STANDING_CODE: /[Uu]\d+(?=\s+[Ss][Tt][Aa][Nn][Dd][Ii][Nn][Gg]|\s*,|\s+[Oo][Rr])/,
  
  UNKNOWN_PHRASE: {
    match: /[A-Za-z][A-Za-z0-9\s,.-]*(?:equivalent|proficiency|permission|instructor|department|advisor|approval|consent|completion|satisfactory|requirement|knowledge|sufficient|level|placement|examination|exam|standing|major|minor|credit|semester|year|gpa|grade)[A-Za-z0-9\s,.-]*/,
    value: s => s.trim()
  },

  UNEXPECTED: /./,
});

function testMajorTokens() {
  console.log("🔍 Testing MAJOR_CODE tokenization");
  console.log("=".repeat(50));
  
  const testInputs = [
    "CSE major",
    "CSE or ISE major", 
    "CSE, ISE or DAS major"
  ];
  
  testInputs.forEach(input => {
    console.log(`\n📝 Input: "${input}"`);
    console.log("─".repeat(30));
    
    lexer.reset(input);
    let token;
    const tokens = [];
    
    try {
      while ((token = lexer.next())) {
        tokens.push({
          type: token.type,
          value: token.value,
          text: token.text
        });
      }
      
      console.log("✅ Tokens:");
      tokens.forEach((t, i) => {
        console.log(`  ${i + 1}. ${t.type}: "${t.value || t.text}"`);
      });
      
    } catch (error) {
      console.log(`❌ Tokenization error: ${error.message}`);
    }
  });
}

testMajorTokens();