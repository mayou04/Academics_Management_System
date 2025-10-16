// Debug CourseList parsing specifically
const nearley = require("nearley");
const grammar = require("../prereq.cjs");

function debugCourseList(input) {
  console.log(`\n🔍 Testing CourseList: "${input}"`);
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
      console.log("Result:", JSON.stringify(parser.results[0], null, 2));

      if (parser.results.length > 1) {
        console.log("\n📝 Additional results:");
        parser.results.slice(1).forEach((result, i) => {
          console.log(`Result ${i + 2}:`, JSON.stringify(result, null, 2));
        });
      }
    }
  } catch (error) {
    console.log("❌ Parse error:", error.message);
  }
}

// Test just the CourseList part
debugCourseList("CSE 373");
debugCourseList("CSE 373 or CSE 385");
debugCourseList("CSE 214, CSE 216");

// Test the full grade requirement
console.log("\n" + "=".repeat(50));
console.log("FULL GRADE REQUIREMENTS:");
console.log("=".repeat(50));

debugCourseList("B or higher: CSE 373 or CSE 385");
