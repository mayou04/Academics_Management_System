import { AcademicRecordModel, LogEntryModel } from "@/db/models";
import type { LogEntry, Student } from "@app-types";
import { LogAction } from "./log.types";

export async function addLogEntry(student: Student, entry: Partial<LogEntry>) {
  if (!student.academicRecord) {
    return { success: false, message: "Student has no academic record" };
  }

  const logEntry = await LogEntryModel.create({
    action: LogAction.REMOVE_PROGRAM,
    note: entry.note,
    performingUser: entry.performingUser,
    student: entry.student,
    target: entry.target,
  });

  // 5. Add log entry to student's audit log
  let academicRecordId: string | undefined;
  if (typeof student.academicRecord === "string") {
    academicRecordId = student.academicRecord;
  } else if (typeof student.academicRecord === "object" && student.academicRecord !== null) {
    const record = student.academicRecord as { academicRecordId?: string; id?: string };
    academicRecordId = record.academicRecordId ?? record.id;
  }

  if (academicRecordId) {
    await AcademicRecordModel.findByIdAndUpdate(academicRecordId, {
      $addToSet: { auditLog: logEntry._id },
    });
  }
  return { success: true, message: "Log entry added successfully" };
}
