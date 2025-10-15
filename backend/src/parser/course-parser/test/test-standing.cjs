const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log('🧪 Testing Standing Requirements');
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

// Test standing requirements
testParse("U3 standing", "Simple standing requirement");
testParse("U3 or U4 standing", "Standing requirement with OR");
testParse("U2, U3 or U4 standing", "Complex standing requirement");

// Test a real problematic case
testParse("U3 or U4 standing; CSE major", "Standing + major requirement");