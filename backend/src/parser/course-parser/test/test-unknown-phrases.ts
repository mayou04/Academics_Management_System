// Test file to demonstrate unknown phrase handling
import { parsePrerequisite } from "./prerequisite.service.js";

// Test cases with unknown phrases
const testCases = [
  "CSE 373 and equivalent proficiency in Java",
  "PHY 122 and 2 courses in literature",
  "Permission of instructor and CSE 303",
  "U3 standing or higher and MAT 132",
  "Previous experience with machine learning algorithms", // completely unknown
  "CSE 416 or CSE 417", // completely parseable
];

console.log("Testing unknown phrase handling...\n");

for (const testCase of testCases) {
  console.log(`\n📝 Testing: "${testCase}"`);
  console.log("=".repeat(50));

  try {
    const result = parsePrerequisite(testCase);

    console.log("🌳 AST:", JSON.stringify(result.ast, null, 2));

    if (result.unknownPhrases.length > 0) {
      console.log("⚠️  Unknown phrases found:");
      result.unknownPhrases.forEach((phrase, index) => {
        console.log(`   ${index + 1}. "${phrase}"`);
      });
    } else {
      console.log("✅ Fully parsed - no unknown phrases");
    }
  } catch (error) {
    console.error("❌ Parse error:", (error as Error).message);
  }
}

console.log("\n🎯 Summary:");
console.log("- Unknown phrases are collected in the 'unknownPhrases' array");
console.log("- They bubble up to the root level instead of creating UNKNOWN nodes");
console.log("- This gives a cleaner AST structure while preserving important review notes");
