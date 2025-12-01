import { Schema, model } from "mongoose";
import { RequisiteSchema } from "./requisite.schema";
import { HoldType } from "@/holds/hold.types";
import { LogAction } from "@/audit-log/log.types";
import { WaiverType } from "@/requisites/requisite.types";
import { RequestStatus } from "@shared/request";
import { Standing, ProgramType, CollegeType } from "@shared/academic";
import { GradeSymbols, gradesTable } from "@shared/grades";
import { EnrollmentStatus } from "@shared/course";

const rawProgram = new Schema(
  {
    type: { type: String, enum: Object.values(ProgramType) },
    code: { type: String }, // 3-letter code, e.g., CSE
    degree: { type: String }, // 2-letter code, e.g., BS
    requirementVersion: { type: Number }, // semester ID
  },
  { _id: false },
);

const AcademicRecordSchema = new Schema({
  programs: [{ type: Schema.Types.ObjectId, ref: "Program" }], // Declared majors/minors
  _programs: [rawProgram],
  plannedPrograms: [{ type: Schema.Types.ObjectId, ref: "Program" }], // Planned majors/minors
  _plannedPrograms: [rawProgram],
  completedSemesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
  plannedSchedules: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
  cumulativeAttemptedCredits: { type: Number, default: 0 },
  cumulativeEarnedCredits: { type: Number, default: 0 },
  cumulativeGpa: { type: Number, default: 0 },
  graduationSemester: { type: Number }, // semesterId (number)
  standing: { type: String, enum: Object.values(Standing) },
  accountHolds: [{ type: Schema.Types.ObjectId, ref: "AccountHold" }],
  auditLog: [
    // TODO: this should be a nested schema? but we literally have the AuditSchema lol
    {
      action: String,
      field: String,
      previousValue: Schema.Types.Mixed,
      newValue: Schema.Types.Mixed,
      timestamp: Date,
      performedBy: String,
      role: String,
      note: String,
    },
  ],
  degreeRequirementWaivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
  programDeclarationRequests: [{ type: Schema.Types.ObjectId, ref: "ProgramDeclarationRequest" }],
  waivedTimeConflicts: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
  universityEntry: { type: Number }, // semesterId (number)
  AOI: { type: String },
  directAdmit: { type: String },
  college: { type: String, enum: Object.values(CollegeType) },
});

// Pre-save middleware: Aggregate completedSemesters and update cumulative fields
// Follows SBU rules:
// - cumulativeAttemptedCredits: all credits attempted across all semesters
// - cumulativeEarnedCredits: all credits earned (passing grades only) across all semesters
// - cumulativeGpa: weighted average GPA across all semesters (letter grades only, excludes transfer)
AcademicRecordSchema.pre("save", async function (next) {
  if (!this.completedSemesters || this.completedSemesters.length === 0) {
    return next();
  }

  const semesters = await StudentSemesterModel.find({ _id: { $in: this.completedSemesters } });
  let cumulativeAttemptedCredits = 0;
  let cumulativeEarnedCredits = 0;
  let cumulativeGpaSum = 0;
  let cumulativeGpaCredits = 0;

  for (const sem of semesters) {
    const isTransferSemester = sem.semester === 67;
    const attemptedCredits = sem.attemptedCredits || 0;
    const earnedCredits = sem.earnedCredits || 0;

    // Count all attempted and earned credits
    cumulativeAttemptedCredits += attemptedCredits;
    cumulativeEarnedCredits += earnedCredits;

    // For GPA: use weighted average of termGpa by attemptedCredits
    // Exclude transfer semesters from GPA calculation per SBU rules
    if (!isTransferSemester && sem.termGpa && attemptedCredits > 0) {
      cumulativeGpaSum += sem.termGpa * attemptedCredits;
      cumulativeGpaCredits += attemptedCredits;
    }
  }

  this.cumulativeAttemptedCredits = cumulativeAttemptedCredits;
  this.cumulativeEarnedCredits = cumulativeEarnedCredits;
  this.cumulativeGpa = cumulativeGpaCredits > 0 ? cumulativeGpaSum / cumulativeGpaCredits : 0;

  // Calculate standing based on cumulativeEarnedCredits (SBU rules)
  const earned = this.cumulativeEarnedCredits || 0;
  if (!this.standing) {
    if (earned < 24) this.standing = Standing.Freshman;
    else if (earned < 57) this.standing = Standing.Sophomore;
    else if (earned < 85) this.standing = Standing.Junior;
    else this.standing = Standing.Senior;
  }

  next();
});

const UniversityRequirementSchema = new Schema({
  type: { type: String, enum: ["SBC", "CREDITS_TOTAL"], required: true },
  requisite: { type: RequisiteSchema, required: true },
});

const ProgramSchema = new Schema({
  type: { type: String, enum: Object.values(ProgramType), required: true }, // e.g. Major, Minor
  name: { type: String, required: true },
  programCode: { type: String }, // e.g. "CSE"
  degree: { type: String }, // e.g. "BS"
  admissionRequisite: { type: RequisiteSchema },
  degreeRequisite: { type: RequisiteSchema, required: true },
  effectiveSemester: { type: Number, required: true }, // semesterId (number)
  waivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
  excludedMajors: { type: [String], default: [] }, // e.g. ["CSE", "ISE"]
  excludedMinors: { type: [String], default: [] }, // e.g. ["CSE", "ISE"]
  college: { type: String, enum: Object.values(CollegeType), required: true },
});
const ProgramDeclarationRequestSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    program: { type: Schema.Types.ObjectId, ref: "Program", required: true },
    effectiveSemester: { type: Number, required: true }, // semesterId (number)
    isApproved: { type: Boolean, default: false },
    approvals: { type: Map, of: Boolean, default: {} },
    status: {
      type: String,
      enum: Object.values(RequestStatus),
      default: "Pending",
      required: true,
    },
    // keep timestamps
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

const StudentSemesterEntrySchema = new Schema({
  // courseSection may not be available for historical/imported records.
  courseSection: { type: Schema.Types.ObjectId, ref: "CourseSection" },
  status: { type: String, enum: Object.values(EnrollmentStatus), required: true },
  workload: { type: Number },
  waitlistPosition: { type: Number },
  waivers: [{ type: Schema.Types.ObjectId, ref: "Waiver" }],
  timeConflictRequest: { type: Schema.Types.ObjectId, ref: "CoursePermission" },
  attemptedCredits: { type: Number, default: 0 },
  earnedCredits: { type: Number, default: 0 },
  GPNC: { type: String, enum: GradeSymbols },
  gradeSymbol: { type: String, enum: GradeSymbols },
  _classNumber: { type: Number }, // OR (_department, _courseNumber, _sectionNumber) <= uniquely identifies a course section
  _department: { type: String },
  _courseNumber: { type: Number },
  _sectionNumber: { type: String },
  transfer: {
    university: { type: String },
    class: { type: String },
  },
  // The "Memory" of the system - approval pipeline overrides
  overrides: {
    prerequisites: {
      isWaived: { type: Boolean, default: false },
      waivedBy: { type: Schema.Types.ObjectId, ref: "User" },
      waivedAt: Date,
    },
    timeConflict: {
      // Master flag - true ONLY when all 3 approvals below are true
      isWaived: { type: Boolean, default: false },
      // Slot 1: Instructor of the course they want to ADD
      newSectionApproval: {
        isApproved: { type: Boolean, default: false },
        approverId: { type: Schema.Types.ObjectId, ref: "User" },
        date: Date,
      },
      // Slot 2: Instructor of the course they already HAVE (conflicting)
      conflictingSectionApproval: {
        isApproved: { type: Boolean, default: false },
        approverId: { type: Schema.Types.ObjectId, ref: "User" },
        date: Date,
      },
      // Slot 3: Department Advisor
      advisorApproval: {
        isApproved: { type: Boolean, default: false },
        approverId: { type: Schema.Types.ObjectId, ref: "User" },
        date: Date,
      },
    },
    deptPermission: {
      isGranted: { type: Boolean, default: false },
      grantedBy: { type: Schema.Types.ObjectId, ref: "User" },
      grantedAt: Date,
    },
  },
  // Metadata for Advisors/Instructors
  detectedErrors: [String],
  conflictingSectionId: { type: Schema.Types.ObjectId, ref: "CourseSection" },
  // Audit trail for pipeline
  // Hmmm I don't know why it's here but AI suggest this...delete it if u want
  pipelineHistory: [
    {
      status: { type: String, enum: Object.values(EnrollmentStatus) },
      timestamp: { type: Date, default: Date.now },
      reason: { type: String },
    },
  ],
});

// Pre-save middleware: Calculate earnedCredits based on grade
StudentSemesterEntrySchema.pre("save", async function (next) {
  // Transfer courses: all credits are earned (pre-approved)
  // Check if transfer object has actual content (university or class field)
  if (this.transfer && (this.transfer.university || this.transfer.class)) {
    this.earnedCredits = this.attemptedCredits || 0;
    return next();
  }

  // No grade yet (in-progress, planned, or not graded): no earned credits
  if (!this.gradeSymbol) {
    this.earnedCredits = 0;
    return next();
  }

  // Look up grade in SBU grades table
  const gradeInfo = gradesTable[this.gradeSymbol as keyof typeof gradesTable];

  // If grade is passing (A-D, P, S, R), award earned credits
  // If grade is not passing (F, I, W, NC, NR, U, Q), no earned credits
  this.earnedCredits = gradeInfo?.isPassing ? this.attemptedCredits || 0 : 0;

  next();
});

StudentSemesterEntrySchema.post("save", async function () {
  const parentSemester = await StudentSemesterModel.findOne({ courses: this._id });
  if (parentSemester) await parentSemester.save();
});

const StudentSemesterSchema = new Schema({
  termGpa: { type: Number, default: 0 },
  credits: { type: Number, default: 0 },
  attemptedCredits: { type: Number, default: 0 },
  earnedCredits: { type: Number, default: 0 },
  courses: [{ type: Schema.Types.ObjectId, ref: "StudentSemesterEntry" }],
  semester: { type: Number, required: true },
  permissions: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
  gpa: { type: Number, default: 0 },
});

// Pre-save middleware: Aggregate credits and termGpa for StudentSemester before saving
// Follows SBU grading rules:
// - attemptedCredits: all courses enrolled (including in-progress, incomplete, withdrawn)
// - earnedCredits: only courses with passing grades (A-D, P, S, R)
// - termGpa: weighted average of letter grades only (A-F), excludes P/NC/S/U/I/W/R/transfer
StudentSemesterSchema.pre("save", async function (next) {
  const entries = await StudentSemesterEntryModel.find({ _id: { $in: this.courses } });
  let attemptedCredits = 0;
  let earnedCredits = 0;
  let gpaSum = 0;
  let gpaCredits = 0;

  for (const entry of entries) {
    const credits = entry.attemptedCredits || 0;

    // Count all enrolled courses toward attempted credits (even in-progress, incomplete, withdrawn)
    attemptedCredits += credits;

    // Transfer credits: count toward earnedCredits but not GPA
    // Check if transfer object has actual content (university or class field)
    if (entry.transfer && (entry.transfer.university || entry.transfer.class) && credits > 0) {
      earnedCredits += credits;
      continue;
    }

    // No grade yet (in-progress, planned): skip GPA and earned credits
    if (!entry.gradeSymbol) {
      continue;
    }

    const gradeSymbol = entry.gradeSymbol.trim();
    const gradeInfo = gradesTable[gradeSymbol as keyof typeof gradesTable];

    if (!gradeInfo) {
      // Unknown grade symbol: skip
      continue;
    }

    // SBU Rule: Earned credits = all passing grades (A-D, P, S, R)
    // Grades I, W, F, NC, NR, U, Q do NOT earn credits
    if (gradeInfo.isPassing) {
      earnedCredits += entry.earnedCredits || credits;
    }

    // SBU Rule: GPA calculation only includes letter grades (A-F)
    // Excludes P, NC, S, R, U, I, W, and transfer courses
    if (gradeInfo.includeInGpa && credits > 0) {
      gpaSum += gradeInfo.gpaValue * credits;
      gpaCredits += credits;
    }
  }

  // Calculate termGpa (0 if no GPA-eligible courses)
  this.termGpa = gpaCredits > 0 ? gpaSum / gpaCredits : 0;
  this.attemptedCredits = attemptedCredits;
  this.earnedCredits = earnedCredits;

  next();
});

// Trigger parent AcademicRecord save for cascading update
StudentSemesterSchema.post("save", async function (doc) {
  const record = await AcademicRecordModel.findOne({ completedSemesters: doc._id });
  if (record) await record.save();
});

const AccountHoldSchema = new Schema({
  description: { type: String, required: true },
  placedByUser: { type: Number, required: false }, // SBU_ID of user
  placedAt: { type: Date, default: Date.now },
  department: { type: String, required: true },
  note: String,
  type: { type: String, enum: Object.values(HoldType), required: true },
});

const WaiverSchema = new Schema({
  type: { type: String, enum: Object.values(WaiverType), required: true },
  description: { type: String, required: true },
  grantedByUser: { type: Number, required: false }, // SBU_ID of user
  grantedAt: { type: Date, default: Date.now },
  note: String,
  target: { type: Schema.Types.Mixed },
  // For degree requirement waivers: the course being waived (e.g., "CSE 214")
  courseId: { type: String },
  // For degree requirement waivers: credits associated with the waived course
  credits: { type: Number },
  // For degree requirement waivers: the grade to treat the waived course as having
  grade: { type: String },
});

const LogEntrySchema = new Schema({
  action: { type: String, enum: Object.values(LogAction), required: true },
  note: { type: String },
  performingUser: { type: Schema.Types.ObjectId, ref: "User", required: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  target: { type: Schema.Types.Mixed },
});

const IncompleteDeadlineRequestSchema = new Schema(
  {
    gradeEntry: { type: Schema.Types.ObjectId, ref: "GradeEntry", required: true },
    newDeadline: { type: Date, required: true },
    justification: { type: String, required: true },
    instructor: { type: Schema.Types.ObjectId, ref: "User", required: true },
    isApproved: { type: Boolean, default: false },
    registrar: { type: Schema.Types.ObjectId, ref: "User" },
    approvedAt: Date,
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
export const IncompleteDeadlineRequestModel = model("IncompleteDeadlineRequest", IncompleteDeadlineRequestSchema);
