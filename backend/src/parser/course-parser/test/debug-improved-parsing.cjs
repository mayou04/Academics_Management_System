// Test the improved parse result selection
const { parsePrerequisite } = require("../prerequisite.service.ts");

function testImprovedParsing(input) {
  console.log(`\n🔍 Testing improved parsing: "${input}"`);
  console.log("─".repeat(50));

  try {
    const result = parsePrerequisite(input);

    if (!result.ast) {
      console.log("❌ No AST generated");
      return;
    }

    console.log("✅ Parsed AST:");
    console.log(JSON.stringify(result.ast, null, 2));

    // Check if grade constraints are applied correctly
    if (result.ast.type === "OR" && result.ast.children) {
      const allHaveGrade = result.ast.children.every(
        (child) => child.type === "CONSTRAINT" && child.minGrade,
      );
      console.log(
        `\n📊 All courses have grade constraints: ${allHaveGrade ? "✅" : "❌"}`,
      );
    }

    if (result.unknownPhrases && result.unknownPhrases.length > 0) {
      console.log(`\n⚠️  Unknown phrases: ${result.unknownPhrases.join(", ")}`);
    }
  } catch (error) {
    console.log("❌ Error:", error.message);
  }
}

// Test the problematic cases
testImprovedParsing("B or higher: CSE 373 or CSE 385");
testImprovedParsing("C or higher in CSE 214 or CSE 216");
testImprovedParsing("B or higher: CSE 373, CSE 385");

// Test simpler cases to make sure they still work
testImprovedParsing("CSE 373");
testImprovedParsing("C or higher: CSE 214");
