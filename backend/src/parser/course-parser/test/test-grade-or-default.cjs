const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log("🧪 Testing Grade Requirements Default to OR");
console.log("============================================================");

function testParse(input, description) {
  console.log(`\n🔍 ${description}`);
  console.log(`📝 Input: "${input}"`);
  console.log("──────────────────────────────────────────────────");

  try {
    const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    if (parser.results.length > 1) {
      console.log(
        `⚠️  Multiple parse results (${parser.results.length}) - grammar still ambiguous`,
      );
    } else {
      console.log("✅ Deterministic parse (single result)");
    }

    console.log("📊 Result:", JSON.stringify(parser.results[0], null, 2));
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test cases for grade requirements
testParse("C or higher in CSE 214", "Single course should not create OR node");
testParse(
  "C or higher in CSE 214, CSE 216",
  "Comma-separated should default to OR",
);
testParse("C or higher in CSE 214 or CSE 216", "Explicit OR should be OR");
testParse("C or higher in CSE 214 and CSE 216", "Explicit AND should be AND");
