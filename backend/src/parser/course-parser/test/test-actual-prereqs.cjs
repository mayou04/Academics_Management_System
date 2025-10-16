// Test actual prerequisites found in the scraped data
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function testPrereq(courseCode, prereqString) {
  console.log(`\n📚 ${courseCode}`);
  console.log(`🧪 "${prereqString}"`);
  console.log("─".repeat(60));

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(prereqString.trim());

    if (parser.results.length === 0) {
      console.log("❌ No parse results");
      return;
    }

    const result = parsePrerequisiteWithNotes(parser.results[0]);

    if (result.ast) {
      console.log("🌳 AST:", JSON.stringify(result.ast, null, 2));
    } else {
      console.log("🌳 AST: null");
    }

    if (result.unknownPhrases && result.unknownPhrases.length > 0) {
      console.log("🚨 Unknown:", result.unknownPhrases.join(", "));
    } else {
      console.log("✅ Perfect parse");
    }
  } catch (error) {
    console.error("💥 Error:", error.message.split("\n")[0]);

    if (error.token) {
      const { text, line, col, offset } = error.token;
      console.error(
        `🚨 Syntax error near token: "${text}" (line ${line}, col ${col}, offset ${offset})`,
      );
    } else if (parser && parser.lexer && parser.lexer.buffer) {
      // Moo lexer info if available
      const { buffer, index } = parser.lexer;
      const context = buffer.slice(Math.max(0, index - 20), index + 20);
      console.error(`🚨 Error near: “…${context}…” (at index ${index})`);
    }
  }
}

console.log("🎯 ACTUAL SCRAPED PREREQUISITE TESTING");
console.log("═".repeat(60));

// Real prerequisites from the scraped data
testPrereq("CSE ???", "C or higher in CSE 114");
testPrereq("AMS/MAT", "AMS 151 or MAT 125 or MAT 131");
testPrereq("CSE ???", "C or higher in CSE 214; CSE major");
testPrereq(
  "CSE ???",
  "C or higher in CSE 214 or co-requisite CSE 260 and CSE major",
);
testPrereq(
  "CSE ???",
  "CSE 130 or CSE 220 or ESE 124 or ESG 111 or BME 120 or MEC 102",
);
testPrereq("CSE ???", "CSE 160");
testPrereq("CSE ???", "WRT 102; CSE or ISE or DAS major; U3 or U4 standing");

console.log("\n🏆 Real data testing complete!");
