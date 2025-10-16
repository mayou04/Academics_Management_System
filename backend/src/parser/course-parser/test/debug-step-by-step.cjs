// Test grammar structure step by step
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

const { Parser, Grammar } = nearley;

// Let's try to understand what rules are available
console.log("🔍 Grammar info:");
console.log("Number of rules:", grammar.ParserRules.length);

// Let's try parsing step by step
function stepByStepParse(input) {
  console.log(`\n🧪 Step-by-step parsing: "${input}"`);

  const parser = new Parser(Grammar.fromCompiled(grammar));

  for (let i = 0; i < input.length; i++) {
    const char = input[i];
    console.log(`Step ${i + 1}: Adding '${char}'`);

    try {
      parser.feed(char);
      console.log(`  ✅ Success, ${parser.results.length} results so far`);
    } catch (e) {
      console.log(`  ❌ Failed: ${e.message.substring(0, 100)}...`);
      return;
    }
  }

  console.log(`\n🎯 Final: ${parser.results.length} results`);
  if (parser.results.length > 0) {
    console.log("First result:", JSON.stringify(parser.results[0], null, 2));
  }
}

stepByStepParse("CSE major");
