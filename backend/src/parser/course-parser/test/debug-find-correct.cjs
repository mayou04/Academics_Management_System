// Test if we need to force Result 2 to be the primary result
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function testGradeConstraintLogic(input) {
  console.log(`\n🔍 Testing: "${input}"`);
  console.log("─".repeat(40));

  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));

  try {
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No valid parse found");
      return;
    }

    // Find the result where all courses have the grade constraint
    const correctResult = parser.results.find((result) => {
      if (result.type === "OR" && result.children) {
        return result.children.every(
          (child) => child.type === "CONSTRAINT" && child.minGrade === "B",
        );
      }
      return false;
    });

    if (correctResult) {
      console.log("✅ Found correct interpretation:");
      console.log(JSON.stringify(correctResult, null, 2));
    } else {
      console.log("❌ No correct interpretation found");
      console.log("Available results:");
      parser.results.forEach((result, i) => {
        console.log(`Result ${i + 1}:`, JSON.stringify(result, null, 2));
      });
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test different patterns
testGradeConstraintLogic("B or higher: CSE 373 or CSE 385");
testGradeConstraintLogic("C or higher in CSE 214 or CSE 216");
testGradeConstraintLogic("B or higher: CSE 373, CSE 385");
