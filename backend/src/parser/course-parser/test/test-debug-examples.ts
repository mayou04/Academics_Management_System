// ========== COMPREHENSIVE DEBUGGING GUIDE ==========
// This file demonstrates how to debug the prerequisite parser and understand its behavior

import { parsePrerequisite } from "./prerequisite.service.js";

console.log("🔧 PREREQUISITE PARSER DEBUGGING GUIDE");
console.log("=".repeat(60));

// ========== TEST CASES WITH DETAILED EXPLANATIONS ==========

const testCases = [
  {
    name: "Simple Course",
    input: "CSE 373",
    expected: "Single COURSE node",
    debugNotes: "Should create a clean COURSE node with courseId='CSE 373'",
  },

  {
    name: "Basic AND Operation",
    input: "CSE 373 and MAT 126",
    expected: "AND node with two COURSE children",
    debugNotes: "Tests basic logical operation and precedence",
  },

  {
    name: "Basic OR Operation",
    input: "CSE 373 or CSE 417",
    expected: "OR node with two COURSE children",
    debugNotes: "Tests OR precedence (lower than AND)",
  },

  {
    name: "Precedence Test - AND binds tighter than OR",
    input: "CSE 373 and MAT 126 or PHY 122",
    expected: "OR node with (CSE 373 AND MAT 126) as left child, PHY 122 as right",
    debugNotes: "Critical test! Should be: ((CSE 373 AND MAT 126) OR PHY 122)",
  },

  {
    name: "Semicolon as High-Level AND",
    input: "CSE 373; MAT 126",
    expected: "AND node (semicolon acts as AND)",
    debugNotes: "Semicolons separate major requirement groups",
  },

  {
    name: "Complex Precedence - All Three Levels",
    input: "CSE 373 and MAT 126 or PHY 122; CSE 417",
    expected: "AND at root (semicolon), with complex OR subtree",
    debugNotes: "Should be: (((CSE 373 AND MAT 126) OR PHY 122) AND CSE 417)",
  },

  {
    name: "Grade Constraint",
    input: "C or higher in CSE 373",
    expected: "CONSTRAINT node wrapping COURSE node",
    debugNotes: "Tests grade requirement parsing and nesting",
  },

  {
    name: "Parentheses Override Precedence",
    input: "CSE 373 and (MAT 126 or PHY 122)",
    expected: "AND with second child being OR node",
    debugNotes: "Parentheses should force OR to be evaluated as a unit",
  },

  {
    name: "Unknown Phrase Handling",
    input: "CSE 373 and permission of instructor",
    expected: "AND node with one child, plus unknown phrase note",
    debugNotes: "Unknown phrases should bubble up, not create UNKNOWN nodes",
  },

  {
    name: "Multiple Unknown Phrases",
    input: "equivalent proficiency in programming and 2 courses in literature",
    expected: "No AST (all unknown), two phrases in unknownPhrases array",
    debugNotes: "Tests complete unknown phrase collection",
  },

  {
    name: "Mixed Known and Unknown",
    input: "CSE 373 and equivalent proficiency in Java programming",
    expected: "Single COURSE node with unknown phrase collected",
    debugNotes: "Shows how unknown phrases are filtered out cleanly",
  },
];

// ========== RUN TESTS WITH DETAILED OUTPUT ==========

for (let i = 0; i < testCases.length; i++) {
  const testCase = testCases[i];

  console.log(`\n📋 TEST ${i + 1}: ${testCase.name}`);
  console.log("─".repeat(50));
  console.log(`📝 Input: "${testCase.input}"`);
  console.log(`🎯 Expected: ${testCase.expected}`);
  console.log(`💡 Debug Notes: ${testCase.debugNotes}`);

  try {
    const result = parsePrerequisite(testCase.input);

    // ========== AST ANALYSIS ==========
    if (result.ast) {
      console.log(`\n🌳 AST Structure:`);
      console.log(JSON.stringify(result.ast, null, 2));

      // Analyze the structure
      if (result.ast.type === "AND") {
        console.log(`✅ Root is AND node with ${result.ast.children?.length || 0} children`);
      } else if (result.ast.type === "OR") {
        console.log(`✅ Root is OR node with ${result.ast.children?.length || 0} children`);
      } else if (result.ast.type === "COURSE") {
        console.log(`✅ Root is COURSE node: ${result.ast.courseId}`);
      } else if (result.ast.type === "CONSTRAINT") {
        console.log(`✅ Root is CONSTRAINT node with grade: ${result.ast.minGrade}`);
      }
    } else {
      console.log(`❌ No AST generated (all content was unknown)`);
    }

    // ========== UNKNOWN PHRASE ANALYSIS ==========
    if (result.unknownPhrases.length > 0) {
      console.log(`\n⚠️  Unknown Phrases Found (${result.unknownPhrases.length}):`);
      result.unknownPhrases.forEach((phrase, index) => {
        console.log(`   ${index + 1}. "${phrase}"`);
      });
      console.log(`💭 These need manual review by administrators`);
    } else {
      console.log(`\n✅ Fully parsed - no unknown phrases`);
    }
  } catch (error) {
    console.error(`❌ Parse Error: ${(error as Error).message}`);
    console.log(`🔍 Debug: Check grammar rules or lexer token definitions`);
  }

  console.log("\n");
}

// ========== DEBUGGING TIPS ==========
console.log("\n🛠️  DEBUGGING TIPS");
console.log("=".repeat(60));
console.log(`
1. **AST Structure Issues**:
   - Empty children arrays → Check grammar for null productions
   - Wrong precedence → Verify layer order in grammar (SemicolonExpr → OrExpr → AndExpr)
   - Missing nodes → Check if lexer tokens are defined correctly

2. **Unknown Phrase Issues**:
   - Phrases not captured → Check UNKNOWN_PHRASE regex in lexer
   - Too many unknowns → Check token order (keywords must come before UNKNOWN_PHRASE)
   - Wrong phrases → Verify regex patterns and boundaries

3. **Precedence Debugging**:
   - "A and B or C" should be "((A and B) or C)"
   - Use parentheses to test: "(A and B) or C" vs "A and (B or C)"
   - Check buildChain function for left-associativity

4. **Lexer Issues**:
   - Unexpected tokens → Check UNEXPECTED catch-all
   - Case sensitivity → Verify case-insensitive regex patterns
   - Missing punctuation → Ensure all operators are defined

5. **Common Failures**:
   - Module not found → Check CJS/ES module compatibility
   - Grammar compilation → Run 'npx nearleyc prereq.ne -o prereq.cjs'
   - Token conflicts → Reorder lexer definitions (specific before general)
`);
