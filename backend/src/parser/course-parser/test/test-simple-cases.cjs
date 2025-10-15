const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log('🧪 Testing Simple Multi-Course Cases');
console.log('============================================================');

function testParse(input, description) {
  console.log(`\n🔍 ${description}`);
  console.log(`📝 Input: "${input}"`);
  console.log('──────────────────────────────────────────────────');
  
  try {
    const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));
    parser.feed(input);
    
    if (parser.results.length === 0) {
      console.log('❌ No parse results');
      return;
    }
    
    console.log('✅ Parse results:', parser.results.length);
    console.log('📊 Result:', JSON.stringify(parser.results[0], null, 2));
    
  } catch (error) {
    console.log('❌ Parse error:', error.message.split('\n')[0]);
  }
}

// Test simple cases that should work
testParse("AMS 151", "Single AMS course");
testParse("ESE 124", "Single ESE course"); 
testParse("AMS 151 or MAT 125", "Simple OR");
testParse("AMS 151 or MAT 125 or MAT 131", "Triple OR");
testParse("AMS 151; MAT 125", "Simple semicolon AND");
testParse("AMS 161 or MAT 127 or MAT 132; AMS 210 or MAT 211", "Complex multi-course chain");