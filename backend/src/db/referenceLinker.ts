import { Types } from "mongoose";
import { AcademicRecordModel, ProgramModel } from "@/db/models";

/**
 * Link AcademicRecord._programs and _plannedPrograms to Program documents.
 * For each rawProgram, find the Program with matching type, code, degree, and the largest effectiveSemester <= requirementVersion.
 * Then, set AcademicRecord.programs/plannedPrograms to the found Program._id.
 */
export async function linkAcademicRecordPrograms(): Promise<void> {
  const records = await AcademicRecordModel.find({});
  for (const record of records) {
    // Link declared programs
    if (Array.isArray(record._programs)) {
      const linkedIds: Types.ObjectId[] = [];
      for (const raw of record._programs) {
        const match = await ProgramModel.find({
          type: raw.type,
          programCode: raw.code,
          degree: raw.degree,
          effectiveSemester: { $lte: raw.requirementVersion },
        })
          .sort({ effectiveSemester: -1 })
          .limit(1);
        if (match.length > 0 && !linkedIds.some((id) => id.equals(match[0]._id))) {
          linkedIds.push(match[0]._id);
        }
      }
      record.programs = linkedIds;
    }

    // Link planned programs
    if (Array.isArray(record._plannedPrograms)) {
      const linkedIds: Types.ObjectId[] = [];
      for (const raw of record._plannedPrograms) {
        const match = await ProgramModel.find({
          type: raw.type,
          programCode: raw.code,
          degree: raw.degree,
          effectiveSemester: { $lte: raw.requirementVersion },
        })
          .sort({ effectiveSemester: -1 })
          .limit(1);
        if (match.length > 0 && !linkedIds.some((id) => id.equals(match[0]._id))) {
          linkedIds.push(match[0]._id);
        }
      }
      record.plannedPrograms = linkedIds;
    }

    await record.save();
  }
}
