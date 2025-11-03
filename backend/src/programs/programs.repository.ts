import type { Program } from "@app-types";
import { UniversityRequirementModel } from "../db/academic.schema";
import { ProgramModel } from "../db/academic.schema";
import { ProgramType } from "@app-types/enums";

// 4.22 Declare majors and minors. Students can declare up to 2 majors and 3 minors, consistent with the
// policies in the Undergraduate Bulletin, especially the Selecting an Academic Program section. Requests
// to declare a major or minor effective in a particular term can be submitted between the dates specified
// in the university’s academic calendars and require approval from a department-level academic advisor.
// Restricted majors and minors (such as CSE) have course requirements or GPA requirements for
// admission; department-level academic advisors can waive these requirements. Requests to transfer
// into CEAS (where all majors are restricted), by declaring an AOI or a major in CEAS without currently
// being an AOI or a major in CEAS, requires approval of a CEAS academic advisor. SAM does not support
// honors programs, specializations, or 5-year BS/MS programs.

// routes:
// get a specific degree
//    this is to check the admission requirements
//    if they have finished this degree

// get all general ed requirements/

/**
 * getProgramById(programId) - Get a specific program (major/minor) by ID
  Returns the program with its admission and degree requirements
  Used to check what's needed to declare or complete a program
  getProgramByCode(programCode, effectiveTerm?) - Get a program by its code (e.g., "CSE")

  Optional term parameter to get the version effective for that term
  Returns the most recent version if no term specified
  getPrograms(filters?) - Get all programs with optional filters

  Filters could include: type (MAJOR/MINOR), department, college, effective term
  Returns a list of available programs
  getUniversityRequirements(type?) - Get university-level requirements

  Type could be: CREDITS_TOTAL, SBC, GPE, etc.
  Returns the general education and university-wide graduation requirements
  getRestrictedPrograms() - Get all programs marked as restricted

  Returns programs that have admission requirements (like CSE)
  Used to determine which programs need advisor approval

 */

export function toProgram(doc: Record<string, unknown> | null): Program | null {
  if (!doc) return null;
  return {
    ...doc,
    _id: doc._id?.toString() ?? "",
  } as Program;
}

/**
 *
 * @param type Major, Minor
 * @param programName "Computer Science"
 * @returns the latest version of the program
 */
export async function findProgramByName(type: ProgramType, programName: string): Promise<Program | null> {
  const program = await ProgramModel.findOne({
    type,
    name: programName,
  })
    .sort({ effectiveTerm: -1 })
    .lean();

  return toProgram(program);
}

export async function findSpecificProgramByName(
  type: ProgramType,
  programName: string,
  effectiveTerm: number,
): Promise<Program | null> {
  const program = await ProgramModel.findOne({
    type,
    name: programName,
    effectiveTerm,
  }).lean();

  return toProgram(program);
}
