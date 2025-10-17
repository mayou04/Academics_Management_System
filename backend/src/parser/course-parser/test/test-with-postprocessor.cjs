const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

console.log("🧪 Testing with Postprocessor (like real data test)");
console.log("============================================================");

function testParseWithPostprocessor(input, description) {
  console.log(`\n🔍 ${description}`);
  console.log(`📝 Input: "${input}"`);
  console.log("──────────────────────────────────────────────────");

  try {
    const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));
    parser.feed(input.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results from grammar");
      return;
    }

    console.log("✅ Grammar parsed successfully");

    // Now test the postprocessor
    const rawResult = parser.results[0];
    const result = parsePrerequisiteWithNotes(rawResult);

    console.log("📊 Postprocessor result:");
    console.log("  AST:", JSON.stringify(result.ast, null, 2));
    console.log("  Unknown phrases:", result.unknownPhrases);
  } catch (error) {
    console.log("❌ Error:", error.message);
  }
}

// Test the failing cases with postprocessor
testParseWithPostprocessor(
  "CSE 130 or CSE 220 or ESE 124 or ESG 111 or BME 120 or MEC 102",
  "CSE 230 case",
);
testParseWithPostprocessor(
  "CSE 214 or CSE 230 or CSE 260 or ISE 208; ISE or CSE major",
  "CSE 311 case",
);
testParseWithPostprocessor(
  "CSE 214 or CSE 260; CSE or ISE major",
  "CSE 333 case",
);
testParseWithPostprocessor("U2 standing or higher", "CSE 301 case");
testParseWithPostprocessor(
  "C or higher: CSE 320 or ESE 280; CSE Major or ECE major.",
  "CSE 306 case",
);
testParseWithPostprocessor(
  "CSE, ISE or DAS major; U3 or U4 standing; one D.E.C. E or SNW course",
  "CSE 312case",
);
