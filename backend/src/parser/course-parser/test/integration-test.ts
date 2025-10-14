// Integration test showing how to use the prerequisite parser with real course data

import { processCoursePrerequisites } from "./course-parser/prerequisite.service.js";

// Example course data (similar to what you'd get from your scraper)
const sampleCourses = [
  {
    code: "CSE 214",
    title: "Data Structures",
    prerequisites: "C or higher in CSE 114",
  },
  {
    code: "CSE 220",
    title: "Systems Fundamentals I",
    prerequisites: "C or higher in CSE 214; CSE major",
  },
  {
    code: "CSE 303",
    title: "Intermediate Programming in Java",
    prerequisites: "CSE 216 or CSE 260",
  },
  {
    code: "CSE 416",
    title: "Software Engineering",
    prerequisites: "C or higher in (CSE 303 or CSE 373) and U3 or U4 standing",
  },
];

console.log("🧪 Testing Prerequisite Parser Integration\n");

sampleCourses.forEach((course, index) => {
  console.log(`--- Course ${index + 1}: ${course.code} ---`);
  console.log(`Title: ${course.title}`);
  console.log(`Prerequisites (raw): "${course.prerequisites}"`);

  try {
    const processedCourse = processCoursePrerequisites(course);

    if (processedCourse.prerequisiteAST) {
      console.log("✅ Parsed AST:");
      console.log(JSON.stringify(processedCourse.prerequisiteAST, null, 2));

      // Example: Check what type of requirement this is
      const ast = processedCourse.prerequisiteAST;
      if (ast.type === "CONSTRAINT") {
        console.log(`📝 This is a grade constraint: ${ast.minGrade} or higher required`);
      } else if (ast.type === "AND") {
        console.log(`📝 This has ${ast.children.length} AND requirements`);
      } else if (ast.type === "OR") {
        console.log(`📝 This has ${ast.children.length} OR options`);
      }
    } else {
      console.log("❌ No prerequisites found or parsing failed");
    }
  } catch (error) {
    console.error(`❌ Error processing course: ${(error as Error).message}`);
  }

  console.log("\n");
});

// Example of how you might use this with your MongoDB/Mongoose models
console.log("💾 Example MongoDB Integration:");
console.log("When saving courses to MongoDB, you would now have both:");
console.log("1. prerequisitesRaw: 'C or higher in CSE 214; CSE major'");
console.log("2. prerequisiteAST: { type: 'AND', children: [...] }");
console.log("\nThe AST can be used for:");
console.log("- ✅ Validating student schedules");
console.log("- 🔍 Searching courses by prerequisite type");
console.log("- 📊 Analyzing course dependency graphs");
console.log("- 🤖 Automated degree planning");
