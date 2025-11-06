import { Schema, model } from "mongoose";
import { RequisiteSchema } from "@/db/requisite.schema";
import {
  Standing,
  ProgramType,
  HoldType,
  LogAction,
  WaiverType,
  CollegeType,
  EnrollmentStatus,
  RequestStatus,
} from "@app-types/enums";

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: programs, standing (recommended for queries)
const AcademicRecordSchema = new Schema(
  {
    programs: [{ type: Schema.Types.ObjectId, ref: "Program" }], // Declared majors/minors
    completedSemesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
    cumulativeGpa: { type: Number, default: 0 },
    cumulativeCredits: { type: Number, default: 0 },
    graduationTerm: { type: Number, ref: "Semester" },
    plannedSchedules: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
    standing: { type: String, enum: Object.values(Standing) },
    accountHolds: [{ type: Schema.Types.ObjectId, ref: "AccountHold" }],
    auditLog: [{ type: Schema.Types.ObjectId, ref: "LogEntry" }],
    degreeRequirementWaivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
    programDeclarationRequests: [{ type: Schema.Types.ObjectId, ref: "ProgramDeclarationRequest" }],
    waivedTimeConflicts: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
    universityEntry: { type: Object, required: false }, // { semester, year }
    declaredMajors: [{ type: String }],
    declaredMinors: [{ type: String }],
    plannedMajors: [{ type: String }],
    plannedMinors: [{ type: String }],
    degrees: [{ type: String }],
    majorRequirementVersions: [{ type: Object }],
    minorRequirementVersions: [{ type: Object }],
    plannedMajorRequirementVersions: [{ type: Object }],
    plannedMinorRequirementVersions: [{ type: Object }],
    transferCourses: [{ type: Object }],
    coursePlan: [{ type: Object }],
    createdAt: { type: Date, required: false },
    updatedAt: { type: Date, required: false },
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: type (recommended for filtering by requirement type)
const UniversityRequirementSchema = new Schema(
  {
    type: { type: String, enum: ["SBC", "CREDITS_TOTAL"], required: true },
    requisite: { type: RequisiteSchema, required: true },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: (type, name), effectiveTerm (for program queries)
const ProgramSchema = new Schema(
  {
    type: { type: String, enum: Object.values(ProgramType), required: true },
    name: { type: String, required: true },
    programCode: { type: String, required: false }, //  Can't find the code for some
    degree: { type: String, required: false }, // e.g. "Bachelor of Science"
    admissionRequisite: { type: RequisiteSchema },
    degreeRequisite: { type: RequisiteSchema, required: true },
    effectiveTerm: { type: Number, ref: "Semester", required: true },
    waivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
    excludedMajors: { type: [String], default: [] }, // e.g. ["CSE", "ISE"]
    excludedMinors: { type: [String], default: [] }, // e.g. ["CSE", "ISE"]
    college: { type: String, enum: Object.values(CollegeType), required: true },
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: student, program, (student, status)
const ProgramDeclarationRequestSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    program: { type: Schema.Types.ObjectId, ref: "Program", required: true },
    effectiveTerm: { type: Number, ref: "Semester", required: true },
    isApproved: { type: Boolean, default: false },
    approvals: { type: Map, of: Boolean, default: {} },
    status: {
      type: String,
      enum: Object.values(RequestStatus),
      default: "Pending",
      required: true,
    },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: courseSection, status (for enrollment queries)
const StudentSemesterEntrySchema = new Schema(
  {
    // courseSection may not be available for historical/imported records.
    // Make this optional so imports that can't map to a CourseSection still succeed.
    courseSection: { type: Schema.Types.ObjectId, ref: "CourseSection", required: false },
    status: { type: String, enum: Object.values(EnrollmentStatus), required: true },
    gradeSymbol: { type: String, ref: "Grade" },
    workload: Number,
    waitlistPosition: Number,
    waivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
    timeConflictRequest: { type: Schema.Types.ObjectId, ref: "CoursePermission" },
    class_id: { type: Number, required: false },
    department: { type: String, required: false },
    course_num: { type: Number, required: false },
    section: { type: String, required: false },
    semester: { type: String, required: false },
    year: { type: Number, required: false },
    credits: { type: Number, required: false },
    GPNC: { type: String, required: false },
    grade: { type: String, required: false },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: semester, courses (for semester-based queries)
const StudentSemesterSchema = new Schema(
  {
    termGpa: { type: Number, default: 0 },
    credits: { type: Number, default: 0 },
    courses: [{ type: Schema.Types.ObjectId, ref: "StudentSemesterEntry" }],
    semester: { type: Number, ref: "Semester", required: true },
    permissions: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
    // Optionally store cumulativeGpa and cumulativeCredits as of this term for fast lookup
    cumulativeGpa: { type: Number },
    cumulativeCredits: { type: Number },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: placedByUser, department, type, placedAt (for hold management queries)
const AccountHoldSchema = new Schema(
  {
    description: { type: String, required: true },
    placedByUser: { type: Number, required: false }, // SBU_ID of user
    placedAt: { type: Date, default: Date.now },
    department: { type: String, required: true },
    note: String,
    type: { type: String, enum: Object.values(HoldType), required: true },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: type, grantedByUser, grantedAt (for waiver tracking queries)
const WaiverSchema = new Schema(
  {
    type: { type: String, enum: Object.values(WaiverType), required: true },
    description: { type: String, required: true },
    grantedByUser: { type: Number, required: false }, // SBU_ID of user
    grantedAt: { type: Date, default: Date.now },
    note: String,
    target: { type: Schema.Types.Mixed },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: student, performingUser, action, (student, createdAt) for audit trail queries
const LogEntrySchema = new Schema(
  {
    action: { type: String, enum: Object.values(LogAction), required: true },
    note: { type: String },
    performingUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    target: { type: Schema.Types.Mixed },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// --- Model & Type Exports ---

export const AcademicRecordModel = model("AcademicRecord", AcademicRecordSchema);
export const UniversityRequirementModel = model("UniversityRequirement", UniversityRequirementSchema);
export const ProgramModel = model("Program", ProgramSchema);
export const ProgramDeclarationRequestModel = model("ProgramDeclarationRequest", ProgramDeclarationRequestSchema);
export const StudentSemesterEntryModel = model("StudentSemesterEntry", StudentSemesterEntrySchema);
export const StudentSemesterModel = model("StudentSemester", StudentSemesterSchema);
export const AccountHoldModel = model("AccountHold", AccountHoldSchema);
export const WaiverModel = model("Waiver", WaiverSchema);
export const LogEntryModel = model("LogEntry", LogEntrySchema);

export const ensureAcademicCollections = async () => {
  await AcademicRecordModel.createCollection();
  await AccountHoldModel.createCollection();
  await LogEntryModel.createCollection();
  await ProgramModel.createCollection();
  await ProgramDeclarationRequestModel.createCollection();
  await StudentSemesterModel.createCollection();
  await StudentSemesterEntryModel.createCollection();
  await UniversityRequirementModel.createCollection();
};
