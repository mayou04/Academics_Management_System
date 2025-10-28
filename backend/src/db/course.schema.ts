import { Schema, model } from "mongoose";
import { RequisiteSchema } from "@/db/requisite.schema";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus } from "@app-types/enums";

// New sub-schema for repeating meeting times and locations
// EMBEDDED SCHEMA
const MeetingTimeSchema = new Schema({
  timeStart: Date,
  timeEnd: Date,
  weekdays: [{ type: String, enum: Object.values(DayOfWeek) }],
  location: { type: Schema.Types.ObjectId, ref: "Location" },
});

// PRIMARY INDEX: _id (String) - Course code (e.g., "CSE300")
// SECONDARY INDICES: (department, number), sbcs (for SBC requirement queries)
const CourseSchema = new Schema(
  {
    courseCode: { type: String, required: true }, // Using course code like "CSE300" as the ID
    department: { type: String, required: true },
    term: { type: String, required: true },
    number: { type: Number, required: true },
    credits: { type: Number, required: true },
    requisite: { type: RequisiteSchema, required: true },
    sbcs: [{ type: String, ref: "SBC" }],
    preOrCorequisite: { type: String }, // Raw pre-or-corequisite text (keeps unparsed expressions like "MAT 125 or higher or AMS 151 or higher")
    name: { type: String, required: true },
    description: { type: String, required: true },
    antirequisites: { type: String },
    prerequisites: { type: String },
    corequisites: { type: String },
    advisoryPrerequisites: { type: String },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
    grading: { type: String },
    notes: { type: String },
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: (semester, classNbr) - composite index for uniqueness across terms
// FOREIGN KEY INDICES: instructors, courseStatus, waitlist
const CourseSectionSchema = new Schema(
  {
    classNbr: { type: Number, required: true }, // The 5-digit class number (not unique across semesters)
    // NOTE: This might be a 6-digit for next semester. 5-digit no more guaranteeed
    semester: { type: Schema.Types.ObjectId, ref: "Semester", required: true },
    course: { type: Schema.Types.ObjectId, ref: "Course", required: true },
    sectionNumber: { type: Number, required: true },
    type: { type: String, enum: Object.values(CourseSectionType), required: true },
    gradeEntries: [{ type: Schema.Types.ObjectId, ref: "GradeEntry" }],
    meetingTimes: [MeetingTimeSchema],
    associatedSections: [{ type: Schema.Types.ObjectId, ref: "CourseSection" }],
    instructionMode: { type: String, enum: Object.values(InstructionMode), required: true },
    courseStatus: { type: String, enum: Object.values(CourseStatus), required: true },
    instructors: [{ type: Schema.Types.ObjectId, ref: "User" }],
    waitlist: [{ type: Schema.Types.ObjectId, ref: "User" }],
    waitlistCapacity: { type: Number, required: true },
    capacity: { type: Number, required: true },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// Create composite index for (semester, classNbr) uniqueness
CourseSectionSchema.index({ semester: 1, classNbr: 1 }, { unique: true });

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: student, studentSemesterEntry, (student, studentSemesterEntry)
const GradeEntrySchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    studentSemesterEntry: { type: Schema.Types.ObjectId, ref: "StudentSemesterEntry", required: true },
    incompleteDeadline: Date,
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (String) - SBC code
// SECONDARY INDICES: none needed (small collection, queried by _id)
const SBCSchema = new Schema(
  {
    sbc: { type: String, required: true },
    fullName: { type: String, required: true },
    createdAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (String) - Grade symbol (e.g., "A", "C+")
// SECONDARY INDICES: gpaValue, isPassing (for GPA calculations and filtering)
const GradeSchema = new Schema(
  {
    symbol: { type: String, required: true, unique: true }, // The grade symbol like "A" or "C+"
    gpaValue: { type: Number, required: true },
    isPassing: { type: Boolean, required: true },
    includeInGpa: { type: Boolean, required: true },
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: (building, room) for location searches
const LocationSchema = new Schema(
  {
    building: { type: String, required: true },
    room: { type: String, required: true },
    capacity: { type: Number, required: true }, // -1 for location creating during class schedule import
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (String) - Unique group name (e.g., "APPROVED_NATURAL_SCIENCES")
// SECONDARY INDICES: courseIds (for course membership queries)
const CourseGroupSchema = new Schema(
  {
    name: { type: String, unique: true }, // The unique name of the group, e.g., "APPROVED_NATURAL_SCIENCES"
    description: { type: String, required: true },
    courseIds: [{ type: String, ref: "Course" }],
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: (section, student), student (for permission lookups)
const CoursePermissionSchema = new Schema(
  {
    section: { type: Schema.Types.ObjectId, ref: "CourseSection", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    conflictingSection: { type: Schema.Types.ObjectId, ref: "CourseSection" },
    approvals: { type: Map, of: Boolean, default: {} },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

export const CourseModel = model("Course", CourseSchema);
export const CourseSectionModel = model("CourseSection", CourseSectionSchema);
export const GradeEntryModel = model("GradeEntry", GradeEntrySchema);
export const SBCModel = model("SBC", SBCSchema);
export const GradeModel = model("Grade", GradeSchema);
export const LocationModel = model("Location", LocationSchema);
export const CourseGroupModel = model("CourseGroup", CourseGroupSchema);
export const CoursePermissionModel = model("CoursePermission", CoursePermissionSchema);

export const ensureCourseCollections = async () => {
  await CourseModel.createCollection();
  await CourseSectionModel.createCollection();
  await GradeEntryModel.createCollection();
  await SBCModel.createCollection();
  await GradeModel.createCollection();
  await LocationModel.createCollection();
  await CourseGroupModel.createCollection();
  await CoursePermissionModel.createCollection();
};
