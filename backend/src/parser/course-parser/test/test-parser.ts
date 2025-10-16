import nearley from "nearley";
import grammar from "./../prereq.cjs";
import { parsePrerequisiteWithNotes } from "./../prereq-postprocess.cjs";

const { Parser, Grammar } = nearley;

// --- Test Cases ---
// Add any prerequisite strings you want to test here.
const testStrings = [
  "C or higher in CSE 214",
  "C or higher in CSE 214; CSE major",
  "CSE 216 or CSE 260",
  "(CSE 216 or CSE 260) and CSE 220",
  "Level 5 or higher on the mathematics placement examination",
  "U3 or U4 standing",
  "Permission of instructor",
  "C or higher in (CSE 303 or CSE 373)",
];

// --- Parser Execution ---

console.log("🧪 Running prerequisite parser tests...\n");

testStrings.forEach((testString, index) => {
  console.log(`--- Test Case ${index + 1} ---`);
  console.log(`Input: "${testString}"`);

  try {
    // Create a new parser for each string
    const testParser = new Parser(Grammar.fromCompiled(grammar));
    testParser.feed(testString);

    if (testParser.results.length > 1) {
      console.warn("⚠️ Grammar is ambiguous. Multiple parse trees were generated. ", testParser.results.length);
      console.log("Results:", JSON.stringify(testParser.results, null, 2));
    } else if (testParser.results.length === 0) {
      console.error("❌ Error: Incomplete parse. No result found.");
    } else {
      // The parser now outputs the final AST directly
      const ast = testParser.results[0];
      console.log("✅ Parsed AST:", JSON.stringify(ast, null, 2));
    }
  } catch (error) {
    console.error(`❌ Parse Failed: ${(error as Error).message}`);
  }
  console.log("\n");
});
