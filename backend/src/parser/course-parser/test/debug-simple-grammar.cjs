// Simple grammar test to isolate the issue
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

    // Try to get more specific error info
    if (error.token) {
      console.log(`   At token: "${error.token.value}" (${error.token.type})`);
      console.log(`   Position: ${error.token.offset || "unknown"}`);
    }
  }
}

// Test the simple ones that should work
debugParse("CSE 114");
debugParse("C or higher: CSE 114");
debugParse("C or higher in CSE 114");
