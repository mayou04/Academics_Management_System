import type { Types } from "mongoose";
import { AcademicRecordModel, ProgramDeclarationRequestModel, ProgramModel, AcademicAdvisorModel } from "@/db/models";
import { currentSemester } from "@/semester/semester.repository";
import type { AcademicRecord, Program } from "@app-types";
import { RequestStatus } from "@shared/request";
import { ProgramType } from "@shared/academic";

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
    .populate<{ program: Program }>("program")
    .lean()
    .exec();

  return declarations;
}

/**
 * Get all approved programs for a student from their academic record
 */
export async function getApprovedPrograms(academicRecordId: string | AcademicRecord): Promise<Program[]> {
  if (typeof academicRecordId !== "string") {
    academicRecordId = academicRecordId._id;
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
    academicRecordId = academicRecordId._id;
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
    academicRecordId = academicRecordId._id;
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
    academicRecordId = academicRecordId._id;
  }

  const academicRecord = await AcademicRecordModel.findById(academicRecordId)
    .populate<{ programs: Program[] }>("programs")
    .lean()
    .exec();

  if (!academicRecord || !academicRecord.programs) {
    return null;
  }

  const program = academicRecord.programs.find((p) => p._id.toString() === programId.toString());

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
