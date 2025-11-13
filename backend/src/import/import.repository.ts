import { Types } from "mongoose";
import { StudentSemesterEntryModel, StudentSemesterModel, AccountHoldModel, WaiverModel } from "@/db/models";
import { ImportStudentSemesterEntry, ImportPlannedClass, ImportAccountHold, ImportWaiver } from "./import.types";
import { EnrollmentStatus } from "@shared/enrollment";
import { normalizeSectionNumber } from "./import.service";

export async function createStudentSemestersFromEntries(
  entries: ImportStudentSemesterEntry[],
): Promise<Types.ObjectId[]> {
  const grouped = new Map<number, ImportStudentSemesterEntry[]>();
  for (const entry of entries) {
    if (!grouped.has(entry._semester)) grouped.set(entry._semester, []);
    grouped.get(entry._semester)!.push(entry);
  }

  const semesterIds: Types.ObjectId[] = [];
  for (const [semesterKey, classes] of grouped.entries()) {
    const entryIds: Types.ObjectId[] = [];
    for (const _class of classes) {
      const entry = new StudentSemesterEntryModel({
        status: _class.grade ? EnrollmentStatus.COMPLETED : EnrollmentStatus.ENROLLED,
        workload: _class.credits,
        attemptedCredits: _class.credits,
        earnedCredits: _class.credits,
        gradeSymbol: _class.grade,
        _classNumber: _class._classNumber,
        _department: _class._department,
        _courseNumber: _class._courseNumber,
        _sectionNumber: _class._sectionNumber ? normalizeSectionNumber(_class._sectionNumber) : undefined,
        class: typeof _class.class === "string" ? _class.class : _class.class ? String(_class.class) : undefined,
        university:
          typeof _class.university === "string"
            ? _class.university
            : _class.university
              ? String(_class.university)
              : undefined,
      });
      await entry.save();
      entryIds.push(entry._id);
    }
    const studentSemester = new StudentSemesterModel({
      courses: entryIds,
      semester: semesterKey,
    });
    await studentSemester.save();
    semesterIds.push(studentSemester._id);
  }
  return semesterIds;
}

// Planned semesters creation
export async function createPlannedStudentSemestersFromEntries(
  entries: ImportPlannedClass[],
): Promise<Types.ObjectId[]> {
  const grouped = new Map<number, ImportPlannedClass[]>();
  for (const entry of entries) {
    if (!grouped.has(entry._semester)) grouped.set(entry._semester, []);
    grouped.get(entry._semester)!.push(entry);
  }

  const semesterIds: Types.ObjectId[] = [];
  for (const [semesterKey, classes] of grouped.entries()) {
    const entryIds: Types.ObjectId[] = [];
    for (const planned of classes) {
      const entry = new StudentSemesterEntryModel({
        status: EnrollmentStatus.ENROLLED,
        workload: planned.credits,
        attemptedCredits: planned.credits,
        earnedCredits: 0,
        gradeSymbol: undefined,
        _classNumber: undefined,
        _department: planned._department,
        _courseNumber: planned._courseNumber,
        _sectionNumber: undefined,
      });
      await entry.save();
      entryIds.push(entry._id);
    }
    const studentSemester = new StudentSemesterModel({
      courses: entryIds,
      semester: semesterKey,
    });
    await studentSemester.save();
    semesterIds.push(studentSemester._id);
  }
  return semesterIds;
}

// Account holds creation
export async function createAccountHoldsFromEntries(entries: ImportAccountHold[]): Promise<string[]> {
  const ids: string[] = [];
  for (const hold of entries) {
    const cleaned: Record<string, unknown> = { ...hold };
    Object.keys(cleaned).forEach((k) => cleaned[k] === undefined && delete cleaned[k]);
    const created = await AccountHoldModel.create(cleaned);
    ids.push(created._id.toString());
  }
  return ids;
}

// Waivers creation
export async function createWaiversFromEntries(entries: ImportWaiver[]): Promise<string[]> {
  const ids: string[] = [];
  for (const waiver of entries) {
    const cleaned: Record<string, unknown> = { ...waiver };
    Object.keys(cleaned).forEach((k) => cleaned[k] === undefined && delete cleaned[k]);
    const created = await WaiverModel.create(cleaned);
    ids.push(created._id.toString());
  }
  return ids;
}
