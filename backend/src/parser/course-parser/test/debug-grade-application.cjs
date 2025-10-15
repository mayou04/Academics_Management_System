// Test grade constraints specifically
const { parsePrerequisite } = require("../prerequisite.service.ts");

function testGradeApplication(input, expectedConstraints) {
  console.log(`\n🔍 "${input}"`);
  console.log("─".repeat(60));

  try {
    const result = parsePrerequisite(input);

    if (!result.ast) {
      console.log("❌ No AST");
      return;
    }

    // Count actual constraints
    const actualConstraints = countConstraints(result.ast);

    console.log(
      `📊 Expected ${expectedConstraints} constraints, got ${actualConstraints}`,
    );

    if (actualConstraints === expectedConstraints) {
      console.log("✅ CORRECT - All courses have grade constraints!");
    } else {
      console.log("❌ INCORRECT - Missing grade constraints");
    }

    console.log("🌳 Structure:", JSON.stringify(result.ast, null, 2));
  } catch (error) {
    console.log("❌ Error:", error.message);
  }
}

function countConstraints(node) {
  if (!node || typeof node !== "object") return 0;

  let count = 0;

  if (node.type === "CONSTRAINT") {
    count = 1;
  }

  if (node.children && Array.isArray(node.children)) {
    for (const child of node.children) {
      count += countConstraints(child);
    }
  }

  if (node.child) {
    count += countConstraints(node.child);
  }

  return count;
}

console.log("🎯 GRADE CONSTRAINT APPLICATION TEST");
console.log("═".repeat(60));

// Test cases where grade should apply to multiple courses
testGradeApplication("B or higher: CSE 373 or CSE 385", 2);
testGradeApplication("C or higher in CSE 214 or CSE 216", 2);
testGradeApplication("A or higher: MAT 132, PHY 121", 2);

// Control cases
testGradeApplication("C or higher: CSE 214", 1);
testGradeApplication("CSE 373 or CSE 385", 0);
