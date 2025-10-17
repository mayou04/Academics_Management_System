// Test createConstraintNode and createAttributeNode functions
const {
  createConstraintNode,
  createAttributeNode,
} = require("../prereq-postprocess.cjs");

console.log("🧪 Testing createConstraintNode:");
const constraint = createConstraintNode("C", {
  type: "COURSE",
  courseId: "CSE 214",
});
console.log(JSON.stringify(constraint, null, 2));

console.log("\n🧪 Testing createAttributeNode for major:");
const major = createAttributeNode("MAJOR", ["CSE", "ISE"]);
console.log(JSON.stringify(major, null, 2));

console.log("\n🧪 Testing createAttributeNode for standing:");
const standing = createAttributeNode("STANDING", ["U3", "U4"]);
console.log(JSON.stringify(standing, null, 2));
