// Test colon grade requirement specifically
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function debugGradeColon(input) {
  console.log(`\n🧪 Testing: "${input}"`);
  console.log("─".repeat(50));

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(input.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    console.log(`✅ Raw result: ${JSON.stringify(parser.results[0], null, 2)}`);

    const result = parsePrerequisiteWithNotes(parser.results[0]);
    console.log(`✅ Processed AST: ${JSON.stringify(result.ast, null, 2)}`);
    if (result.unknownPhrases.length > 0) {
      console.log(`⚠️  Unknown: ${result.unknownPhrases.join(", ")}`);
    }
  } catch (error) {
    console.log(`❌ Parse error: ${error.message}`);
  }
}

debugGradeColon("C or higher: CSE 214");
