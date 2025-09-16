import { Schema, model, InferSchemaType } from "mongoose";
import { schemaOptions } from "@/schemas/common";
import { RequisiteSchema } from "@/schemas/requisite.schema";
import { Standing, ProgramType } from "@/types/enums";

const AcademicRecordSchema = new Schema({
  programs: [{ type: Schema.Types.ObjectId, ref: "Program" }],
  completedSemesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
  cumulativeGpa: { type: Number, default: 0 },
  cumulativeCredits: { type: Number, default: 0 },
  graduationTerm: { type: Number, ref: "Semester" },
  plannedSchedules: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
  standing: { type: String, enum: Object.values(Standing) },
  accountHolds: [{ type: Schema.Types.ObjectId, ref: "AccountHold" }],
  auditLog: [{ type: Schema.Types.ObjectId, ref: "LogEntry" }],
}, schemaOptions);

const ProgramSchema = new Schema({
  type: { type: String, enum: Object.values(ProgramType), required: true },
  name: { type: String, required: true },
  requisite: { type: RequisiteSchema, required: true },
}, schemaOptions);

const StudentSemesterEntrySchema = new Schema({
  courseSection: { type: Number, ref: "CourseSection", required: true },
  status: { type: String, required: true },
  gradeSymbol: { type: String, ref: "Grade" },
  workload: Number,
  waitlistPosition: Number,
  waivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
}, schemaOptions);

const StudentSemesterSchema = new Schema({
  termGpa: { type: Number, default: 0 },
  credits: { type: Number, default: 0 },
  courses: [{ type: Schema.Types.ObjectId, ref: "StudentSemesterEntry" }],
  semester: { type: Number, ref: "Semester", required: true },
  permissions: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
}, schemaOptions);

const AccountHoldSchema = new Schema({
  description: { type: String, required: true },
  placedByUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  placedAt: { type: Date, default: Date.now },
  department: { type: String, required: true },
  note: String,
}, schemaOptions);

const WaiverSchema = new Schema({
  description: { type: String, required: true },
  grantedByUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  grantedAt: { type: Date, default: Date.now },
  note: String,
}, schemaOptions);

const LogEntrySchema = new Schema({
  note: { type: String, required: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
}, schemaOptions);


// --- Model & Type Exports ---

export const AcademicRecord = model("AcademicRecord", AcademicRecordSchema);
export const Program = model("Program", ProgramSchema);
export const StudentSemesterEntry = model("StudentSemesterEntry", StudentSemesterEntrySchema);
export const StudentSemester = model("StudentSemester", StudentSemesterSchema);
export const AccountHold = model("AccountHold", AccountHoldSchema);
export const Waiver = model("Waiver", WaiverSchema);
export const LogEntry = model("LogEntry", LogEntrySchema);