import yaml from "yaml";
import { StatusCodes } from "http-status-codes";
import { ApiResponse } from "@shared/apiResponse";
import { ProgramType } from "@shared/academic";

// THIS FILE IS ONLY FOR TESTING DON'T USE IT

/**
 * Import graduation requirements from YAML content
 * Creates university-level requirements and SBC definitions
 */
export async function importGraduationRequirements(yamlContent: string): Promise<ApiResponse<any>> {
  try {
    const data = yaml.parse(yamlContent);
    console.log("Parsed YAML data:", data);
    let programInfo = [];
    for (let i = 0; i < data.length; i++) {
      const programData = data[i];
      programInfo.push({
        type: programData.type as ProgramType,
        name: programData.name,
        programCode: programData.programCode || "",
        degree: programData.degree,
      });
    }
    // This would typically create UniversityRequirement documents
    // For now, we'll just acknowledge the data is parsed
    // In a full implementation, you'd create requisite AST nodes here

    // TODO: Actually implement the degree requirement storage logic
    // Will either use the same or create a brand new function for parsing the tree nodes, probably the same though
    // Save it to the database, and we will fetch using the degree shorthand codes like "CSE", "AMS", etc.

    return {
      type: "simple",
      success: true,
      message: "Graduation requirements imported successfully",
      data: programInfo,
      statusCode: StatusCodes.OK,
    };
  } catch (error) {
    console.error("Error importing graduation requirements:", error);
    return {
      type: "error",
      success: false,
      message: "Failed to import graduation requirements",
      data: null,
      statusCode: StatusCodes.INTERNAL_SERVER_ERROR,
    };
  }
}
