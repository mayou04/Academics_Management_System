// Test file specifically for slash notation and case-insensitive handling
import { parsePrerequisite } from './prerequisite.service.js';

console.log("🧪 TESTING SLASH NOTATION AND CASE-INSENSITIVE PARSING");
console.log("=" .repeat(70));

const testCases = [
  {
    name: "Simple Slash Notation",
    input: "PHY 122/124",
    expected: "OR node with PHY 122 and PHY 124 as children",
    notes: "Should parse 'PHY 122/124' as '(PHY 122 OR PHY 124)'"
  },
  
  {
    name: "Multi-Number Slash Notation", 
    input: "PHY 122/124/126",
    expected: "OR node with three PHY courses",
    notes: "Should handle multiple slash-separated numbers"
  },
  
  {
    name: "Complex Real-World Example",
    input: "PHY 122/124, or PHY 126 and PHY 127 and PHY 134",
    expected: "OR node with slash notation on left, AND chain on right",
    notes: "Tests slash notation + complex logical operations"
  },
  
  {
    name: "Full Complex Example",
    input: "PHY 122/124, or PHY 126 and PHY 127 and PHY 134, or PHY 132 and PHY 134, or PHY 142 and PHY 134",
    expected: "Large OR tree with mixed slash notation and AND chains",
    notes: "Real prerequisite from your example"
  },
  
  {
    name: "Case Insensitive Keywords",
    input: "CSE 373 AND mat 126 OR phy 122",
    expected: "Should parse despite mixed case",
    notes: "Tests case-insensitive 'and', 'or' handling"
  },
  
  {
    name: "Case Insensitive Grade Requirements",
    input: "C OR HIGHER IN cse 373",
    expected: "CONSTRAINT node with case-normalized course",
    notes: "Tests case handling in grade requirements"
  },
  
  {
    name: "Mixed with Unknown Phrases",
    input: "PHY 122/124 and sufficient knowledge of calculus",
    expected: "AND with slash notation + unknown phrase collection",
    notes: "Tests combination of parseable and unknown content"
  }
];

// Run tests
for (let i = 0; i < testCases.length; i++) {
  const test = testCases[i];
  
  console.log(`\n📋 TEST ${i + 1}: ${test.name}`);
  console.log("─".repeat(50));
  console.log(`📝 Input: "${test.input}"`);
  console.log(`🎯 Expected: ${test.expected}`);
  console.log(`💡 Notes: ${test.notes}`);
  
  try {
    const result = parsePrerequisite(test.input);
    
    if (result.ast) {
      console.log(`\n🌳 AST Structure:`);
      console.log(JSON.stringify(result.ast, null, 2));
      
      // Special analysis for slash notation
      if (result.ast.type === 'OR' && test.name.includes('Slash')) {
        console.log(`✅ Slash notation created OR node with ${result.ast.children?.length || 0} alternatives`);
        result.ast.children?.forEach((child, idx) => {
          if (child.type === 'COURSE') {
            console.log(`   ${idx + 1}. Course: ${child.courseId}`);
          }
        });
      }
    } else {
      console.log(`❌ No AST generated`);
    }
    
    if (result.unknownPhrases.length > 0) {
      console.log(`\n⚠️  Unknown Phrases (${result.unknownPhrases.length}):`);
      result.unknownPhrases.forEach((phrase, idx) => {
        console.log(`   ${idx + 1}. "${phrase}"`);
      });
    }
    
  } catch (error) {
    console.error(`❌ Parse Error: ${(error as Error).message}`);
  }
}

console.log(`\n🎯 SLASH NOTATION EXPLANATION`);
console.log("─".repeat(50));
console.log(`
The slash notation "PHY 122/124" is a common shorthand in course catalogs that means:
"PHY 122 OR PHY 124" - either course satisfies the requirement.

Our parser:
1. Recognizes the pattern COURSE_PREFIX + NUMBER + "/" + NUMBER(s)
2. Extracts the prefix (PHY) and all numbers (122, 124)  
3. Creates individual course codes (PHY 122, PHY 124)
4. Wraps them in an OR node

This allows complex prerequisites like:
"PHY 122/124, or PHY 126 and PHY 127"
→ "((PHY 122 OR PHY 124) OR (PHY 126 AND PHY 127))"
`);