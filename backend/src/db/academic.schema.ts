import { Schema, model } from "mongoose";
import { RequisiteSchema } from "@/db/requisite.schema";
import { Standing, HoldType, LogAction, WaiverType, CollegeType, RequestStatus } from "@app-types/enums";
import { GradeSymbols } from "@shared/grades";
import { EnrollmentStatus, ProgramType } from "@shared/enrollment";

// subdocument of AcademicRecordSchema
const rawProgram = new Schema(
  {
    type: { type: String, enum: Object.values(ProgramType) },
    code: { type: String }, // 3-letter code, e.g., CSE
    degree: { type: String }, // 2-letter code, e.g., BS
    requirementVersion: { type: Number }, // semester ID
  },
  { _id: false },
);

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: programs, standing (recommended for queries)
const AcademicRecordSchema = new Schema(
  {
    programs: [{ type: Schema.Types.ObjectId, ref: "Program" }], // Declared majors/minors
    _programs: [rawProgram],
    plannedPrograms: [{ type: Schema.Types.ObjectId, ref: "Program" }], // Planned majors/minors
    _plannedPrograms: [rawProgram],
    completedSemesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
    plannedSchedules: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
    cumulativeAttemptedCredits: { type: Number, default: 0 },
    cumulativeEarnedCredits: { type: Number, default: 0 },
    cumulativeCredits: { type: Number, default: 0 }, // Alias for cumulativeEarnedCredits (for compatibility)
    cumulativeGpa: { type: Number, default: 0 },
    graduationSemester: { type: Number }, // semesterId (number)
    standing: { type: String, enum: Object.values(Standing) },
    accountHolds: [{ type: Schema.Types.ObjectId, ref: "AccountHold" }],
    auditLog: [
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
    createdAt: { type: Date, required: false },
    updatedAt: { type: Date, required: false },
  },
  { timestamps: true },
);

// Pre-save middleware: Aggregate completedSemesters and update cumulative fields before saving AcademicRecord
AcademicRecordSchema.pre("save", async function (next) {
  if (!this.completedSemesters || this.completedSemesters.length === 0) {
    return next();
  }
  const semesters = await StudentSemesterModel.find({ _id: { $in: this.completedSemesters } });
  // console.log(semesters);
  let cumulativeAttemptedCredits = 0;
  let cumulativeEarnedCredits = 0;
  let cumulativeGpa = 0;
  let totalGpaCredits = 0;
  semesters.forEach((sem) => {
    const isTransferSemester = sem.semester === 67;
    cumulativeAttemptedCredits += sem.attemptedCredits || 0;
    cumulativeEarnedCredits += sem.earnedCredits || 0;
    // Exclude transfer semester from GPA calculation per SBU rules
    if (!isTransferSemester && sem.gpa && sem.attemptedCredits) {
      cumulativeGpa += sem.gpa * sem.attemptedCredits;
      totalGpaCredits += sem.attemptedCredits;
    }
  });
  this.cumulativeAttemptedCredits = cumulativeAttemptedCredits;
  this.cumulativeEarnedCredits = cumulativeEarnedCredits;
  (this as unknown as Record<string, unknown>).cumulativeCredits = cumulativeEarnedCredits; // Set both fields for compatibility
  this.cumulativeGpa = totalGpaCredits ? cumulativeGpa / totalGpaCredits : 0;
  // console.log("[AcademicRecordSchema.pre] Calculated cumulative:", {
  //   cumulativeAttemptedCredits,
  //   cumulativeEarnedCredits,
  //   cumulativeGpa: this.cumulativeGpa,
  //   totalGpaCredits,
  // });

  // Calculate standing based on cumulativeEarnedCredits
  let standing = this.standing;
  const earned = this.cumulativeEarnedCredits || 0;
  if (!standing) {
    // Use Standing enum values
    if (earned < 24) standing = Standing.Freshman;
    else if (earned < 57) standing = Standing.Sophomore;
    else if (earned < 85) standing = Standing.Junior;
    else standing = Standing.Senior;
    this.standing = standing;
    // console.log("[AcademicRecordSchema.pre] Calculated standing:", standing, "from earned credits:", earned);
  } else {
    // console.log("[AcademicRecordSchema.pre] Standing already set:", standing);
  }

  next();
});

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
    createdAt: { type: Date }, // for type safety
    updatedAt: { type: Date }, // for type safety
  },
  { timestamps: true },
);
// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: student, program, (student, status)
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
    courseSection: { type: Schema.Types.ObjectId, ref: "CourseSection" },
    status: { type: String, enum: Object.values(EnrollmentStatus) },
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
    university: { type: String },
    class: { type: String },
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
    attemptedCredits: { type: Number, default: 0 },
    earnedCredits: { type: Number, default: 0 },
    courses: [{ type: Schema.Types.ObjectId, ref: "StudentSemesterEntry" }],
    semester: { type: Number, required: true },
    permissions: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
    gpa: { type: Number, default: 0 },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

// TP: GPT-4.1 + Claude Sonnet 4.5 (fixed GPA calculation per SBU rules)
// Post-save middleware: When a StudentSemester is saved, update parent AcademicRecord cumulative fields
StudentSemesterSchema.post("save", async function (doc) {
  // Import the official grades table from shared
  const { gradesTable } = await import("@shared/grades");

  // --- Step 1: Aggregate credits/GPA from all courses in this semester ---
  const entries = await StudentSemesterEntryModel.find({ _id: { $in: doc.courses } });
  let attemptedCredits = 0;
  let earnedCredits = 0;
  let gpaSum = 0;
  let gpaCredits = 0;

  for (const entry of entries) {
    const credits = entry.attemptedCredits || 0;
    attemptedCredits += credits;

    const gradeSymbol = typeof entry.gradeSymbol === "string" ? entry.gradeSymbol.trim() : "";
    const gradeInfo = gradesTable[gradeSymbol as keyof typeof gradesTable];

    // SBU Rule: Earned credits = all passing grades (including P, S)
    if (gradeInfo?.isPassing) {
      earnedCredits += entry.earnedCredits || credits;
    }

    // SBU Rule: GPA calculation only includes letter grades (A-F), excludes P/NC/S/U/I/W
    if (gradeInfo?.includeInGpa && credits > 0) {
      gpaSum += gradeInfo.gpaValue * credits;
      gpaCredits += credits;
    }
  }

  // Only update if values have changed (avoid infinite loops)
  const newGpa = gpaCredits > 0 ? gpaSum / gpaCredits : 0;
  if (
    doc.attemptedCredits !== attemptedCredits ||
    doc.earnedCredits !== earnedCredits ||
    Math.abs((doc.gpa || 0) - newGpa) > 0.001 // Use epsilon for float comparison
  ) {
    doc.attemptedCredits = attemptedCredits;
    doc.earnedCredits = earnedCredits;
    doc.gpa = newGpa;
    await doc.save();
  }

  // --- Step 2: Update parent AcademicRecord cumulative fields ---
  const record = await AcademicRecordModel.findOne({ completedSemesters: doc._id });
  if (!record) return;

  const semesters = await StudentSemesterModel.find({ _id: { $in: record.completedSemesters } });
  let cumulativeAttemptedCredits = 0;
  let cumulativeEarnedCredits = 0;
  let cumulativeGpaSum = 0;
  let cumulativeGpaCredits = 0;

  for (const sem of semesters) {
    const isTransferSemester = sem.semester === 67;
    cumulativeAttemptedCredits += sem.attemptedCredits || 0;
    cumulativeEarnedCredits += sem.earnedCredits || 0;

    // Cumulative GPA is weighted average across all semesters (exclude transfer semester)
    const semCredits = sem.attemptedCredits || 0;
    if (!isTransferSemester && sem.gpa && semCredits > 0) {
      cumulativeGpaSum += sem.gpa * semCredits;
      cumulativeGpaCredits += semCredits;
    }
  }

  const newCumulativeGpa = cumulativeGpaCredits > 0 ? cumulativeGpaSum / cumulativeGpaCredits : 0;

  if (
    record.cumulativeAttemptedCredits !== cumulativeAttemptedCredits ||
    record.cumulativeEarnedCredits !== cumulativeEarnedCredits ||
    Math.abs((record.cumulativeGpa || 0) - newCumulativeGpa) > 0.001
  ) {
    record.cumulativeAttemptedCredits = cumulativeAttemptedCredits;
    record.cumulativeEarnedCredits = cumulativeEarnedCredits;
    (record as unknown as Record<string, unknown>).cumulativeCredits = cumulativeEarnedCredits; // Set both fields for compatibility
    record.cumulativeGpa = newCumulativeGpa;
    await record.save();
  }
});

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

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: gradeEntry, instructor, registrar, (instructor, isApproved)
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
