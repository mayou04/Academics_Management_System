// Test all restored functionality
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function testParsing(input, description) {
  console.log(`\n🔍 ${description}: "${input}"`);
  console.log("─".repeat(50));

  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));

  try {
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No valid parse found");
    } else {
      console.log("✅ Parsed successfully!");
      console.log("Result:", JSON.stringify(parser.results[0], null, 2));

      if (parser.results.length > 1) {
        console.log(`\n⚠️  ${parser.results.length} ambiguous parses found`);
      }
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test restored functionality
testParsing("C or higher in CSE 114", "Grade requirement (in)");
testParsing("B or higher: CSE 373", "Grade requirement (colon)");
testParsing("B or higher: CSE 373 or CSE 385", "Grade requirement with OR");
testParsing("CSE major", "Major requirement");
testParsing("U3 standing", "Standing requirement (ignored)");
testParsing("CSE 214", "Basic course");
