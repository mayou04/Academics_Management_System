// Test more complex grade requirements
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function debugParse(input) {
  console.log(`\n🔍 Parsing: "${input}"`);
  console.log("─".repeat(40));

  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));

  try {
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No valid parse found");
    } else if (parser.results.length === 1) {
      console.log("✅ Parsed successfully!");
      console.log("Result:", JSON.stringify(parser.results[0], null, 2));
    } else {
      console.log(`⚠️  ${parser.results.length} ambiguous parses found`);
      console.log("First result:", JSON.stringify(parser.results[0], null, 2));
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test various grade requirement patterns
debugParse("C or higher in CSE 114");
debugParse("B or higher: MAT 132, PHY 122");
debugParse("C or higher in CSE 214 and PHY 126");
debugParse("B or higher: CSE 373 or CSE 385");
