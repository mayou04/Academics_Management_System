// Test feeding whole string vs character by character
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

const { Parser, Grammar } = nearley;

function testWhole(input) {
  console.log(`\n🧪 Testing whole string: "${input}"`);

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(input);

    console.log(`✅ Results: ${parser.results.length}`);
    if (parser.results.length > 0) {
      console.log("First result:", JSON.stringify(parser.results[0], null, 2));
    }
  } catch (e) {
    console.log(`❌ Error: ${e.message}`);
  }
}

testWhole("CSE major");
testWhole("U2 standing");
