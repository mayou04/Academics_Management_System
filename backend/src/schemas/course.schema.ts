// schemas/course.schema.ts

import { Schema, model, InferSchemaType } from "mongoose";
import { schemaOptions } from "./common";
import { RequisiteSchema } from "./requisite.schema";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus } from "@/types/enums";

const CourseSchema = new Schema({
  _id: { type: String, alias: "id" }, // Using course code like "CSE300" as the ID
  department: { type: String, required: true },
  number: { type: Number, required: true },
  credits: { type: Number, required: true },
  requisite: { type: RequisiteSchema, required: true },
  sbcs: [{ type: String, ref: "SBC" }],
  name: { type: String, required: true },
  description: { type: String, required: true },
}, { ...schemaOptions, _id: false });

const CourseSectionSchema = new Schema({
  _id: { type: Number, alias: "id" }, // The 5-digit class number
  semester: { type: Number, ref: "Semester", required: true },
  course: { type: String, ref: "Course", required: true },
  sectionNumber: { type: Number, required: true },
  type: { type: String, enum: Object.values(CourseSectionType), required: true },
  gradeEntries: [{ type: Schema.Types.ObjectId, ref: "GradeEntry" }],
  timeStart: Date,
  timeEnd: Date,
  weekdays: [{ type: String, enum: Object.values(DayOfWeek) }],
  location: { type: Schema.Types.ObjectId, ref: "Location" },
  associatedSections: [{ type: Number, ref: "CourseSection" }],
  instructionMode: { type: String, enum: Object.values(InstructionMode), required: true },
  courseStatus: { type: String, enum: Object.values(CourseStatus), required: true },
  instructors: [{ type: Schema.Types.ObjectId, ref: "User" }],
  waitlist: [{ type: Schema.Types.ObjectId, ref: "User" }],
}, { ...schemaOptions, _id: false });

const GradeEntrySchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  studentSemesterEntry: { type: Schema.Types.ObjectId, ref: "StudentSemesterEntry", required: true },
}, schemaOptions);

const SBCSchema = new Schema({
  _id: { type: String },
  name: { type: String, required: true },
}, { ...schemaOptions, _id: false });

const GradeSchema = new Schema({
  _id: { type: String, alias: "id" }, // The grade symbol like "A" or "C+"
  gpaValue: { type: Number, required: true },
  isPassing: { type: Boolean, required: true },
  includeInGpa: { type: Boolean, required: true },
}, { ...schemaOptions, _id: false });

const LocationSchema = new Schema({
  building: { type: String, required: true },
  room: { type: String, required: true },
  capacity: { type: Number, required: true },
}, schemaOptions);

export const Course = model("Course", CourseSchema);
export const CourseSection = model("CourseSection", CourseSectionSchema);
export const GradeEntry = model("GradeEntry", GradeEntrySchema);
export const SBC = model("SBC", SBCSchema);
export const Grade = model("Grade", GradeSchema);
export const Location = model("Location", LocationSchema);