// Test new grammar features: grade requirements, major requirements, standing
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function testParse(input) {
  console.log(`\n🧪 Testing: "${input}"`);
  console.log("─".repeat(50));

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(input.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    if (parser.results.length > 1) {
      console.log(`⚠️  Ambiguous grammar: ${parser.results.length} results`);
    }

    const result = parsePrerequisiteWithNotes(parser.results[0]);
    console.log(`✅ AST: ${JSON.stringify(result.ast, null, 2)}`);
    if (result.unknownPhrases.length > 0) {
      console.log(`⚠️  Unknown: ${result.unknownPhrases.join(", ")}`);
    }
  } catch (error) {
    console.log(`❌ Parse error: ${error.message}`);
  }
}

// Test grade requirements
console.log("🎯 TESTING GRADE REQUIREMENTS");
testParse("C or higher in CSE 214");
testParse("C or higher: CSE 214");
testParse("C or higher: CSE 214, CSE 216");

// Test major requirements
console.log("\n🎯 TESTING MAJOR REQUIREMENTS");
testParse("CSE major");
testParse("CSE or ISE major");
testParse("CSE, ISE or DAS major");

// Test standing requirements
console.log("\n🎯 TESTING STANDING REQUIREMENTS");
testParse("U2 standing");
testParse("U3 or U4 standing");

// Test complex combinations
console.log("\n🎯 TESTING COMBINATIONS");
testParse("CSE 220; CSE major");
testParse("C or higher: CSE 220; CSE major");
testParse("WRT 102; CSE or ISE or DAS major; U3 or U4 standing");
