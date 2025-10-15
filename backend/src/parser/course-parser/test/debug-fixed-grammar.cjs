// Test the fixed grammar with deterministic course lists
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function testFixedGrammar(input, description) {
  console.log(`\n🔍 ${description}: "${input}"`);
  console.log("─".repeat(50));

  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));

  try {
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No valid parse found");
    } else {
      console.log(
        `✅ Parsed! (${parser.results.length} result${parser.results.length > 1 ? "s" : ""})`,
      );
      console.log("Result:", JSON.stringify(parser.results[0], null, 2));

      if (parser.results.length > 1) {
        console.log(`\n⚠️  Found ${parser.results.length} ambiguous parses`);
        parser.results.slice(1).forEach((result, i) => {
          console.log(`Alternative ${i + 2}:`, JSON.stringify(result, null, 2));
        });
      } else {
        console.log("🎯 Single unambiguous parse!");
      }
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test the problematic ambiguous cases
testFixedGrammar(
  "B or higher: CSE 373 or CSE 385",
  "Grade requirement with OR",
);
testFixedGrammar(
  "C or higher in CSE 214 or CSE 216",
  "Grade requirement with IN and OR",
);
testFixedGrammar(
  "B or higher: CSE 373, CSE 385",
  "Grade requirement with comma",
);
testFixedGrammar("C or higher: CSE 214", "Simple grade requirement");
testFixedGrammar("CSE 373 or CSE 385", "Basic course OR");
