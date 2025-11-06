import { AcademicRecordModel, LogEntryModel } from "@/db/academic.schema";
import type { LogEntry, Student } from "@app-types";
import { LogAction } from "@app-types/enums";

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
  const academicRecordId =
    typeof student.academicRecord === "string" ? student.academicRecord : student.academicRecord._id;

  await AcademicRecordModel.findByIdAndUpdate(academicRecordId, {
    $addToSet: { auditLog: logEntry._id },
  });
  return { success: true, message: "Log entry added successfully" };
}
