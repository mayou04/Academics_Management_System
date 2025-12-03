import { Types } from "mongoose";
import pino from "pino";
import {
  AcademicRecordModel,
  ProgramModel,
  StudentSemesterEntryModel,
  StudentSemesterModel,
  CourseModel,
  CourseSectionModel,
} from "@/db/models";

const logger = pino();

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

/**
 * Link StudentSemesterEntry.courseSection to CourseSection after import
 * This function handles both initial linking and relinking after course section updates.
 * If a student entry already has a courseSection reference, it will verify that the
 * referenced section still exists. If not, it will clear the invalid reference and
 * attempt to relink using the department, course number, and section number.
 */
export async function linkStudentEntriesToCourseSections() {
  // Get all semesters with their entries
  const semesters = await StudentSemesterModel.find({}).populate("courses");
  let linked = 0;
  let relinked = 0;
  let notFound = 0;

  for (const semester of semesters) {
    const semesterId = semester.semester;
    if (!semesterId) continue;

    for (const courseEntry of semester.courses) {
      // Skip if courseEntry is just an ObjectId string
      if (typeof courseEntry === "string" || !courseEntry) continue;

      // Type assertion since mongoose populate returns mixed types
      const entry = courseEntry as unknown as {
        _id: unknown;
        _department?: string;
        _courseNumber?: number;
        _sectionNumber?: string;
        courseSection?: unknown;
      };

      const dept = entry._department;
      const num = entry._courseNumber;
      const sec = entry._sectionNumber;

      if (!dept || !num || !sec) continue;

      // If already linked, verify the referenced section still exists
      if (entry.courseSection) {
        const existingSection = await CourseSectionModel.findById(entry.courseSection);
        if (existingSection) {
          // Valid reference, skip relinking
          continue;
        }
        // Invalid reference (section was deleted), clear it and relink below
        await StudentSemesterEntryModel.updateOne({ _id: entry._id }, { $unset: { courseSection: "" } });
      }

      // First, find the Course by department and number
      const course = await CourseModel.findOne({
        department: dept,
        number: num,
      });

      if (!course) {
        notFound++;
        continue;
      }

      // Then find the CourseSection by course ObjectId, section, and semesterId
      const section = await CourseSectionModel.findOne({
        course: course._id,
        sectionNumber: sec,
        semesterId: semesterId,
      });

      if (section) {
        await StudentSemesterEntryModel.updateOne({ _id: entry._id }, { $set: { courseSection: section._id } });
        if (entry.courseSection) {
          relinked++;
        } else {
          linked++;
        }
      } else {
        notFound++;
      }
    }
  }

  // logger.info({ linked, relinked, notFound }, "Linked student entries to course sections");
}
