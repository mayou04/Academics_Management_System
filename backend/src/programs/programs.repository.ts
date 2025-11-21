import type { Types } from "mongoose";
import { AcademicRecordModel, ProgramDeclarationRequestModel, ProgramModel, AcademicAdvisorModel } from "@/db/models";
import { currentSemester } from "@/semester/semester.repository";
import type { AcademicRecord, Program } from "@app-types";
import { RequestStatus } from "@shared/request";
import { ProgramType } from "@shared/academic";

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
  // Only return the fields defined in Program, no _id
  const { type, name, programCode, admissionRequisite, degreeRequisite, effectiveSemester, waivers, college } =
    doc as any;
  return {
    type,
    name,
    programCode,
    admissionRequisite,
    degreeRequisite,
    effectiveSemester,
    waivers,
    college,
  };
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
    .sort({ effectiveSemester: -1 })
    .lean();

  return toProgram(program);
}

export async function findSpecificProgramByName(
  type: ProgramType,
  programName: string,
  effectiveSemester: string,
): Promise<Program | null> {
  const program = await ProgramModel.findOne({
    type,
    name: programName,
    effectiveSemester,
  }).lean();

  return toProgram(program);
}

/**
 * Find the latest version of a program by name and optional code
 * Useful for declarations where we want the newest requirements
 */
export async function findLatestProgram(
  name: string,
  type: ProgramType,
  programCode?: string,
): Promise<Program | null> {
  const query: {
    name: { $regex: RegExp };
    type: ProgramType;
    programCode?: string;
    effectiveSemester?: { $lte: string };
  } = {
    name: { $regex: new RegExp(`^${name}$`, "i") },
    type: type,
  };

  // Only add programCode to query if it's provided
  if (programCode) {
    query.programCode = programCode;
  }

  const semester = await currentSemester();
  if (semester) {
    query.effectiveSemester = { $lte: semester._id };
  }

  const program = await ProgramModel.findOne(query).sort({ effectiveTerm: -1 }).lean();
  return toProgram(program);
}

/**
 * Get all program declarations for a student
 */
export async function getProgramDeclarations(studentId: string | Types.ObjectId) {
  const declarations = await ProgramDeclarationRequestModel.find({ student: studentId })
    .populate<{ program: Program | null }>("program")
    .lean()
    .exec();

  // Ensure every declaration has a fully populated program object
  for (const decl of declarations) {
    if (typeof decl.program === "string" || !decl.program) {
      // If not populated, fetch and populate
      const programObj = await ProgramModel.findById(decl.program).lean();
      decl.program = programObj ? toProgram(programObj) : null;
    }
  }
  return declarations;
}

/**
 * Get all approved programs for a student from their academic record
 */
export async function getApprovedPrograms(academicRecordId: string | AcademicRecord): Promise<Program[]> {
  // Only use string IDs, never expect _id on AcademicRecord
  if (typeof academicRecordId !== "string") {
    throw new Error("academicRecordId must be a string");
  }

  const academicRecord = await AcademicRecordModel.findById(academicRecordId)
    .populate<{ programs: Program[] }>("programs")
    .lean()
    .exec();

  if (!academicRecord) {
    return [];
  }

  return academicRecord.programs;
}

/**
 * Check if student already has a pending declaration for this program
 * Only checks for Pending status since Approved declarations are moved to the programs array
 */
export async function hasExistingDeclaration(
  studentId: string | Types.ObjectId,
  programId: string | Types.ObjectId,
  academicRecordId: string | Types.ObjectId,
): Promise<boolean> {
  const existing = await ProgramDeclarationRequestModel.findOne({
    student: studentId,
    program: programId,
    status: RequestStatus.Pending,
  })
    .lean()
    .exec();

  const alreadyDeclared = await AcademicRecordModel.findOne({
    _id: academicRecordId,
    programs: programId,
  })
    .lean()
    .exec();

  return !!existing || !!alreadyDeclared;
}

/**
 * Create a new program declaration request
 */
export async function createProgramDeclaration(
  studentId: string | Types.ObjectId,
  programId: string | Types.ObjectId,
  effectiveSemester: string | Types.ObjectId,
  approvals: Map<string, boolean>,
) {
  const declaration = await ProgramDeclarationRequestModel.create({
    student: studentId,
    program: programId,
    effectiveSemester,
    isApproved: false,
    approvals,
  });

  return declaration.toObject();
}

/**
 * Add declaration to academic record's programDeclarationRequests
 */
export async function addDeclarationToAcademicRecord(
  academicRecordId: string | AcademicRecord,
  declarationId: string | Types.ObjectId,
): Promise<void> {
  if (typeof academicRecordId !== "string") {
    throw new Error("academicRecordId must be a string");
  }

  await AcademicRecordModel.findByIdAndUpdate(academicRecordId, {
    $addToSet: { programDeclarationRequests: declarationId },
  });
}

/**
 * Remove a program from student's academic record
 */
export async function removeProgramFromAcademicRecord(
  academicRecordId: string | AcademicRecord,
  programId: string | Types.ObjectId,
): Promise<void> {
  if (typeof academicRecordId !== "string") {
    throw new Error("academicRecordId must be a string");
  }

  await AcademicRecordModel.findByIdAndUpdate(academicRecordId, {
    $pull: { programs: programId },
  });
}

/**
 * Find a program in a student's academic record
 */
export async function findProgramInAcademicRecord(
  academicRecordId: string | AcademicRecord,
  programId: string | Types.ObjectId,
): Promise<Program | null> {
  if (typeof academicRecordId !== "string") {
    throw new Error("academicRecordId must be a string");
  }

  const academicRecord = await AcademicRecordModel.findById(academicRecordId)
    .populate<{ programs: Program[] }>("programs")
    .lean()
    .exec();

  if (!academicRecord || !academicRecord.programs) {
    return null;
  }

  // Find by matching programCode or name, since _id is not available
  const program = academicRecord.programs.find((p) => {
    // If programId is a string, match by programCode or name
    return p.programCode === programId || p.name === programId;
  });

  return program || null;
}

/**
 * Get all available programs of a specific type (Major or Minor)
 * Returns unique program names (latest version of each program)
 */
export async function getAvailablePrograms(type: ProgramType): Promise<Program[]> {
  const semester = await currentSemester();
  const query: { type: ProgramType; effectiveTerm?: { $lte: string } } = { type };

  if (semester) {
    query.effectiveTerm = { $lte: semester._id };
  }

  // Get all programs and group by name to get latest version of each
  const programs = await ProgramModel.aggregate([
    { $match: query },
    { $sort: { effectiveTerm: -1 } },
    {
      $group: {
        _id: "$name",
        latestProgram: { $first: "$$ROOT" },
      },
    },
    { $replaceRoot: { newRoot: "$latestProgram" } },
    { $sort: { name: 1 } },
  ]).exec();

  return programs.map((p) => toProgram(p)).filter((p): p is Program => p !== null);
}

/**
 * Cancel a pending program declaration
 * Sets the status to "Cancelled" and removes it from:
 * - Student's academic record programDeclarationRequests array
 * - All assigned advisors' programDeclarationRequests arrays
 * The declaration record is preserved for audit trail purposes
 */
export async function cancelPendingDeclaration(declarationId: string | Types.ObjectId): Promise<void> {
  const declaration = await ProgramDeclarationRequestModel.findById(declarationId);

  if (!declaration) {
    throw new Error("Declaration not found");
  }

  // Only allow cancellation of pending requests
  if (declaration.status !== RequestStatus.Pending) {
    throw new Error(`Cannot cancel a ${declaration.status.toLowerCase()} declaration`);
  }

  // Set status to Cancelled
  declaration.status = RequestStatus.Cancelled;
  await declaration.save();

  // Remove from student's academic record
  await AcademicRecordModel.updateOne(
    { programDeclarationRequests: declarationId },
    { $pull: { programDeclarationRequests: declarationId } },
  );

  // Remove from all advisors' programDeclarationRequests arrays
  await AcademicAdvisorModel.updateMany(
    { programDeclarationRequests: declarationId },
    { $pull: { programDeclarationRequests: declarationId } },
  );
}
