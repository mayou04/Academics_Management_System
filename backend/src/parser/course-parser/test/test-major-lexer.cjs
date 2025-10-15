const moo = require("moo");

// Test the lexer directly
const lexer = moo.compile({
  WS: /[ \t]+/,
  "major": /\b[Mm][Aa][Jj][Oo][Rr]\b/,
  MAJOR_CODE: /[A-Za-z]{3}(?=\s+[Mm][Aa][Jj][Oo][Rr]|\s*,|\s+[Oo][Rr])/,
  UNEXPECTED: /./,
});

console.log('🧪 Testing Lexer for Major Requirements');
console.log('============================================================');

function testLexer(input) {
  console.log(`\n📝 Input: "${input}"`);
  console.log('──────────────────────────────────────────────────');
  
  lexer.reset(input);
  const tokens = [];
  
  try {
    let token;
    while ((token = lexer.next())) {
      tokens.push(token);
    }
    
    console.log('✅ Tokens:');
    tokens.forEach((token, i) => {
      console.log(`  ${i + 1}. ${token.type}: "${token.value}"`);
    });
    
  } catch (error) {
    console.log('❌ Lexer error:', error.message);
  }
}

testLexer("CSE major");
testLexer("CSE or ISE major");
testLexer("CSE, ISE or DAS major");