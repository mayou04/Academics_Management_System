/**
 * 🎯 REAL-WORLD COURSE DATA TESTING
 * =================================
 *
 * This script tests our prerequisite parser against actual scraped course data
 * to see how it performs on real-world prerequisite strings.
 */

const fs = require("fs");
const yaml = require("js-yaml");
const nearley = require("nearley");
const grammar = require("../prereq.cjs");
const { parsePrerequisiteWithNotes } = require("../prereq-postprocess.cjs");

const { Parser, Grammar } = nearley;

function parsePrerequisite(prereqString) {
  if (!prereqString || prereqString.trim() === "") {
    return {
      success: false,
      reason: "empty",
      ast: null,
      unknownPhrases: [],
      rawResult: null,
    };
  }

  try {
    const parser = new Parser(Grammar.fromCompiled(grammar));
    parser.feed(prereqString.trim());

    if (parser.results.length === 0) {
      // No parse results - treat entire string as unknown phrase
      return {
        success: false,
        reason: "has_unknown",
        ast: null,
        unknownPhrases: [prereqString.trim()],
        rawResult: null,
      };
    }

    // Store the raw parse result for debugging
    const rawResult = parser.results[0];
    const result = parsePrerequisiteWithNotes(rawResult);

    if (result.unknownPhrases && result.unknownPhrases.length > 0) {
      return {
        success: false,
        reason: "has_unknown",
        ast: result.ast,
        unknownPhrases: result.unknownPhrases,
        rawResult: rawResult,
      };
    }

    return {
      success: true,
      reason: "perfect",
      ast: result.ast,
      unknownPhrases: [],
      rawResult: rawResult,
    };
  } catch (error) {
    // ANY parse error should be treated as unknown phrase, not a failure
    return {
      success: false,
      reason: "has_unknown", // Changed from 'parse_error' to 'has_unknown'
      ast: null,
      unknownPhrases: [prereqString.trim()], // Treat entire string as unknown
      error: error.message.split("\n")[0],
      fullError: error.message,
      rawResult: null,
    };
  }
}

function analyzeCoursesFile(filePath, fileDescription) {
  console.log(`\n📚 ANALYZING: ${fileDescription}`);
  console.log(`📁 File: ${filePath}`);
  console.log("═".repeat(80));

  try {
    const fileContent = fs.readFileSync(filePath, "utf8");
    const courses = yaml.load(fileContent);

    let stats = {
      total: 0,
      withPrereqs: 0,
      perfect: 0,
      hasUnknown: 0,
      noparse: 0,
      errors: 0,
      empty: 0,
    };

    let examples = {
      perfect: [],
      hasUnknown: [],
      noparse: [],
      errors: [],
    };

    console.log(`📊 Found ${courses.length} courses total`);

    for (const course of courses) {
      stats.total++;

      const prereq = course.prerequisites;
      if (!prereq || prereq.trim() === "") {
        stats.empty++;
        continue;
      }

      stats.withPrereqs++;
      const result = parsePrerequisite(prereq);

      switch (result.reason) {
        case "perfect":
          stats.perfect++;
          if (examples.perfect.length < 5) {
            examples.perfect.push({
              code: course.code,
              prereq,
              ast: result.ast,
            });
          }
          break;
        case "has_unknown":
          stats.hasUnknown++;
          if (examples.hasUnknown.length < 30) {
            examples.hasUnknown.push({
              code: course.code,
              prereq,
              unknownPhrases: result.unknownPhrases,
              ast: result.ast,
            });
          }
          break;
        case "no_parse":
          stats.noparse++;
          if (examples.noparse.length < 5) {
            examples.noparse.push({
              code: course.code,
              prereq,
              ast: result.ast,
            });
          }
          break;
        case "parse_error":
          stats.errors++;
          if (examples.errors.length < 5) {
            examples.errors.push({
              code: course.code,
              prereq,
              error: result.error,
              fullError: result.fullError,
              ast: result.ast,
            });
          }
          break;
        case "empty":
          // Already counted above
          break;
      }
    }

    // Print statistics
    console.log(`\n📈 STATISTICS:`);
    console.log(`   Total courses: ${stats.total}`);
    console.log(`   With prerequisites: ${stats.withPrereqs}`);
    console.log(`   Empty/null prerequisites: ${stats.empty}`);
    console.log(
      `   ✅ Perfect parses: ${stats.perfect} (${Math.round((stats.perfect / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   ⚠️  With unknown phrases: ${stats.hasUnknown} (${Math.round((stats.hasUnknown / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   ❌ Complete parse failures: ${stats.noparse} (${Math.round((stats.noparse / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   💥 Parse errors: ${stats.errors} (${Math.round((stats.errors / stats.withPrereqs) * 100)}%)`,
    );

    // Show examples
    console.log(`\n🎯 EXAMPLES:`);

    if (examples.perfect.length > 0) {
      console.log(`\n✅ PERFECT PARSES (${examples.perfect.length} shown):`);
      examples.perfect.forEach((ex, i) => {
        console.log(`   ${i + 1}. ${ex.code}: "${ex.prereq}"`);
      });
    }

    if (examples.hasUnknown.length > 0) {
      console.log(
        `\n⚠️  WITH UNKNOWN PHRASES (${examples.hasUnknown.length} shown):`,
      );
      examples.hasUnknown.forEach((ex, i) => {
        console.log(`   ${i + 1}. ${ex.code}: "${ex.prereq}"`);
        console.log(`      Unknown: ${ex.unknownPhrases.join(", ")}`);
        console.log(`      AST: ${JSON.stringify(ex.ast, null, 2)}`);
        if (ex.wasParseError) {
          console.log(
            `      Note: Originally a parse error, converted to unknown phrase`,
          );
        }
      });
    }

    if (examples.noparse.length > 0) {
      console.log(`\n❌ PARSE FAILURES (${examples.noparse.length} shown):`);
      console.log(`     AST: ${JSON.stringify(examples.noparse.ast, null, 2)}`);
      examples.noparse.forEach((ex, i) => {
        console.log(`   ${i + 1}. ${ex.code}: "${ex.prereq}"`);
      });
    }

    if (examples.errors.length > 0) {
      console.log(`\n💥 PARSE ERRORS (${examples.errors.length} shown):`);
      console.log(`     AST: ${JSON.stringify(examples.errors.ast, null, 2)}`);
      examples.errors.forEach((ex, i) => {
        console.log(`   ${i + 1}. ${ex.code}: "${ex.prereq}"`);
        console.log(`      Error: ${ex.error}`);
        console.log(`      Full Error: ${ex.fullError}`);
        console.log("");
      });
    }

    return stats;
  } catch (error) {
    console.error(`❌ Error reading file: ${error.message}`);
    return null;
  }
}

console.log("🎯 REAL-WORLD COURSE PREREQUISITE ANALYSIS");
console.log(
  "════════════════════════════════════════════════════════════════════════",
);

// Test on multiple course datasets
// const cseStats = analyzeCoursesFile(
//   "../../../data/cse-courses-scraped.yaml",
//   "CSE Computer Science Courses",
// );

// const psyStats = analyzeCoursesFile(
//   "../../../data/psy-courses-scraped.yaml",
//   "PSY Psychology Courses",
// );

// const amsStats = analyzeCoursesFile(
//   "../../../data/ams-courses-scraped.yaml",
//   "AMS Applied Math & Statistics Courses",
// );

const polStats = analyzeCoursesFile(
  "../../../data/pol-courses-scraped.yaml",
  "POL Political Science Courses",
);

const bioStats = analyzeCoursesFile(
  "../../../data/bio-courses-scraped.yaml",
  "BIO Biology Courses",
);

const ecoStats = analyzeCoursesFile(
  "../../../data/eco-courses-scraped.yaml",
  "ECO Economics Courses",
);

// Skip the all courses file for now to avoid hanging
// const allStats = analyzeCoursesFile(
//   '../data/courses-scraped.yaml',
//   'All University Courses'
// );

console.log("\n" + "═".repeat(80));
console.log("🏆 OVERALL SUMMARY:");

const allDatasets = [
  { name: "CSE", stats: cseStats },
  { name: "PSY", stats: psyStats },
  { name: "AMS", stats: amsStats },
  { name: "POL", stats: polStats },
  { name: "BIO", stats: bioStats },
  { name: "ECO", stats: ecoStats },
];

let totalWithPrereqs = 0;
let totalPerfect = 0;
let totalUnknown = 0;
let totalErrors = 0;
let totalNoparse = 0;

allDatasets.forEach(({ name, stats }) => {
  if (stats) {
    console.log(`📊 ${name} Statistics:`);
    console.log(`   Total courses with prerequisites: ${stats.withPrereqs}`);
    console.log(
      `   Perfect parses: ${stats.perfect} (${Math.round((stats.perfect / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   Has unknown phrases: ${stats.hasUnknown} (${Math.round((stats.hasUnknown / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   Parse errors: ${stats.errors} (${Math.round((stats.errors / stats.withPrereqs) * 100)}%)`,
    );
    console.log(
      `   No parse results: ${stats.noparse} (${Math.round((stats.noparse / stats.withPrereqs) * 100)}%)`,
    );
    console.log("");

    totalWithPrereqs += stats.withPrereqs;
    totalPerfect += stats.perfect;
    totalUnknown += stats.hasUnknown;
    totalErrors += stats.errors;
    totalNoparse += stats.noparse;
  }
});

console.log("📈 COMBINED TOTALS:");
console.log(`   Total courses with prerequisites: ${totalWithPrereqs}`);
console.log(
  `   Perfect parses: ${totalPerfect} (${Math.round((totalPerfect / totalWithPrereqs) * 100)}%)`,
);
console.log(
  `   Has unknown phrases: ${totalUnknown} (${Math.round((totalUnknown / totalWithPrereqs) * 100)}%)`,
);
console.log(
  `   Parse errors: ${totalErrors} (${Math.round((totalErrors / totalWithPrereqs) * 100)}%)`,
);
console.log(
  `   No parse results: ${totalNoparse} (${Math.round((totalNoparse / totalWithPrereqs) * 100)}%)`,
);

console.log(
  "\n🚀 Analysis complete! Parser performance on real data assessed.",
);
