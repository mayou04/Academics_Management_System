// Test the deterministic parsing improvements
const nearley = require("nearley");
const {
  createLogicalNode,
  createCourseNode,
  createConstraintNode,
  createAttributeNode,
  deepFlatten,
} = require("../prereq-postprocess.cjs");

// Test cases to verify deterministic parsing and proper constraint wrapping
const testCases = [
  {
    input: "C or higher in CSE 214, CSE 216",
    description: "Grade requirement with AND course list",
    expected:
      "Should create constraints around individual courses, then AND them",
  },
  {
    input: "B- or higher: CSE 214 or CSE 260",
    description: "Grade requirement with OR course list",
    expected:
      "Should create constraints around individual courses, then OR them",
  },
  {
    input: "CSE major",
    description: "Single major requirement",
    expected: "Should parse as MAJOR_REQUIREMENT with CSE",
  },
  {
    input: "CSE or ISE major",
    description: "Major requirement with OR list",
    expected: "Should parse complete major list before attempting other rules",
  },
  {
    input: "CSE, ISE or DAS major",
    description: "Major requirement with mixed AND/OR",
    expected: "Should deterministically parse the entire major sequence",
  },
];

function testDeterministicParsing() {
  console.log("🧪 Testing Deterministic Parsing Improvements");
  console.log("=".repeat(60));

  try {
    // Try to load the grammar
    console.log("📋 Loading grammar...");
    const grammar = require("../prereq.cjs");
    console.log("✅ Grammar loaded successfully");

    testCases.forEach((testCase, index) => {
      console.log(`\n🔍 Test ${index + 1}: ${testCase.description}`);
      console.log(`📝 Input: "${testCase.input}"`);
      console.log(`🎯 Expected: ${testCase.expected}`);
      console.log("─".repeat(50));

      try {
        const parser = new nearley.Parser(
          nearley.Grammar.fromCompiled(grammar),
        );
        parser.feed(testCase.input);

        if (parser.results.length === 0) {
          console.log("❌ No parse results");
        } else if (parser.results.length === 1) {
          console.log("✅ Deterministic parse (single result)");
          console.log("📊 Result:", JSON.stringify(parser.results[0], null, 2));
        } else {
          console.log(`⚠️  Ambiguous parse (${parser.results.length} results)`);
          console.log("📊 Results:");
          parser.results.forEach((result, i) => {
            console.log(`   ${i + 1}:`, JSON.stringify(result, null, 2));
          });
        }
      } catch (error) {
        console.log(`❌ Parse error: ${error.message}`);
      }
    });
  } catch (error) {
    console.log(`❌ Failed to load grammar: ${error.message}`);
    console.log("💡 Make sure to compile the grammar first with:");
    console.log("   npx nearleyc prereq.ne -o prereq.js");
  }
}

// Run the tests
testDeterministicParsing();
