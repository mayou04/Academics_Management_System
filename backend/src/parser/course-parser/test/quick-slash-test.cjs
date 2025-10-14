// Quick test of slash notation functionality
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function testSlashNotation(input) {
  console.log(`\n🧪 Testing: "${input}"`);
  console.log("─".repeat(40));
  
  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(input.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    const result = parsePrerequisiteWithNotes(parser.results[0]);
    console.log("🌳 AST:", JSON.stringify(result.ast, null, 2));
    
    if (result.unknownPhrases.length > 0) {
      console.log("⚠️  Unknown phrases:", result.unknownPhrases);
    }
    
  } catch (error) {
    console.error("❌ Error:", error.message);
  }
}

// Test cases
testSlashNotation("PHY 122/124");
testSlashNotation("PHY 122/124/126");
testSlashNotation("CSE 373 and PHY 122/124");
testSlashNotation("PHY 122/124, or PHY 126 and PHY 127");

console.log("\n✅ Basic slash notation tests completed");