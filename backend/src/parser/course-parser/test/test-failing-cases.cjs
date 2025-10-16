const nearley = require("nearley");
const grammar = require("../prereq.cjs");

console.log("🧪 Testing Specific Failing Cases from Real Data");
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

    console.log("✅ Parse results:", parser.results.length);
    console.log("📊 Result:", JSON.stringify(parser.results[0], null, 2));
  } catch (error) {
    console.log("❌ Parse error:", error.message.split("\n")[0]);
  }
}

// Test the exact failing cases from real data
testParse(
  "CSE 130 or CSE 220 or ESE 124 or ESG 111 or BME 120 or MEC 102",
  "CSE 230 case",
);
testParse(
  "CSE 214 or CSE 230 or CSE 260 or ISE 208; ISE or CSE major",
  "CSE 311 case",
);
testParse("CSE 214 or CSE 260; CSE or ISE major", "CSE 333 case");
testParse(
  "CSE 113 or CSE 150 or CSE 215 or MAT 200 or MAT 250",
  "CSE 371 case",
);
