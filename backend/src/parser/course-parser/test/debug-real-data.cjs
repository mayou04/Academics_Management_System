const fs = require("fs");
const yaml = require("js-yaml");

console.log("🔍 Checking Real Course Data for Failing Cases");
console.log("============================================================");

try {
  const fileContent = fs.readFileSync(
    "../../../data/cse-courses-scraped.yaml",
    "utf8",
  );
  const courses = yaml.load(fileContent);

  // Find the specific courses that were showing as failures
  const failingCourses = ["CSE 230", "CSE 311", "CSE 333", "CSE 371"];

  for (const courseCode of failingCourses) {
    const course = courses.find((c) => c.code === courseCode);
    if (course) {
      console.log(`\n📋 ${courseCode}:`);
      console.log(`  Prerequisites: "${course.prerequisites}"`);
      console.log(`  Length: ${course.prerequisites.length}`);
      console.log(
        `  Hex: ${Buffer.from(course.prerequisites, "utf8").toString("hex")}`,
      );
    } else {
      console.log(`\n❌ ${courseCode}: Not found`);
    }
  }
} catch (error) {
  console.error("❌ Error reading file:", error.message);
}
