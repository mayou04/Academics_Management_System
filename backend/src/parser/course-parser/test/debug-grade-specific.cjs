// Test the recursive apply grade function
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function debugSpecificGrade(input) {
  console.log(`\n🔍 Testing: "${input}"`);
  console.log("─".repeat(40));

  const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));

  try {
    parser.feed(input);

    if (parser.results.length === 0) {
      console.log("❌ No valid parse found");
    } else {
      console.log(
        `✅ Parsed! (${parser.results.length} result${parser.results.length > 1 ? "s" : ""})`,
      );

      // Check all results to see if any of them have the correct structure
      parser.results.forEach((result, i) => {
        console.log(`\nResult ${i + 1}:`);
        console.log(JSON.stringify(result, null, 2));

        // Check if this result correctly applies grade to all courses
        if (result.type === "OR" && result.children) {
          const allConstraints = result.children.every(
            (child) => child.type === "CONSTRAINT" && child.minGrade === "B",
          );
          console.log(
            `  → All courses have B constraint: ${allConstraints ? "✅" : "❌"}`,
          );
        }
      });
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test the problematic case
debugSpecificGrade("B or higher: CSE 373 or CSE 385");
