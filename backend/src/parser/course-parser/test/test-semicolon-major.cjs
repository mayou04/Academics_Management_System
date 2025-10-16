const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log("🧪 Testing Semicolon and Major Requirements");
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

// Test individual components
testParse("CSE major", "Simple major requirement");
testParse("CSE or ISE major", "Major requirement with OR");
testParse("C or higher in CSE 214", "Simple grade requirement");
testParse("CSE 214", "Simple course");
testParse(
  "C or higher in CSE 214; CSE major",
  "Grade requirement + major requirement",
);
testParse("CSE 214; CSE major", "Course + major requirement");
