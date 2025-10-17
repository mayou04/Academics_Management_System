// Test just grade requirements
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function testGrade(input) {
  console.log(`\n🧪 Testing: "${input}"`);
  console.log("─".repeat(50));

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(input.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    const result = parsePrerequisiteWithNotes(parser.results[0]);
    console.log(`✅ AST: ${JSON.stringify(result.ast, null, 2)}`);
    if (result.unknownPhrases.length > 0) {
      console.log(`⚠️  Unknown: ${result.unknownPhrases.join(", ")}`);
    }
  } catch (error) {
    console.log(`❌ Parse error: ${error.message.split("\n")[0]}`);
  }
}

// Test both variants
testGrade("C or higher in CSE 114");
testGrade("C or higher: CSE 114");

// Test what's actually working
testGrade("C or higher: CSE 214");
