import { importGraduationRequirements } from "../degree.service";
import yaml from "js-yaml";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { dirname } from "path";

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

async function analyzeImport() {
  // Get absolute path to the YAML file by walking up to backend dir and then into data/degrees
  const testDir = __dirname;
  const backendDir = path.resolve(testDir, "../../../..");
  const yamlPath = path.join(backendDir, "data", "degrees", "sample-degree.yaml");

  console.log("Reading from:", yamlPath);

  const fileContents = await fs.promises.readFile(yamlPath, "utf8");
  const rawData = yaml.load(fileContents);
  let response = await importGraduationRequirements(fileContents);

  return {
    yamlPath,
    rawData,
    success: response.success,
    statusCode: response.statusCode,
    message: response.message,
    processedData: response.data,
  };
}

async function runTests() {
  console.log("\nAnalyzing degree requirement import...");
  const result = await analyzeImport();
  console.log("File path:", result.yamlPath);
  console.log("Raw YAML Data:", JSON.stringify(result.rawData, null, 2));
  console.log("\nImport Result:");
  console.log("Success:", result.success);
  console.log("Status Code:", result.statusCode);
  console.log("Message:", result.message);
  console.log("Processed Data:", JSON.stringify(result.processedData, null, 2));
}

runTests().catch(console.error);
