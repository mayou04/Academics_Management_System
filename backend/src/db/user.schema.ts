import { Schema, model } from "mongoose";
import { CollegeType, UserRole } from "@app-types/enums";

/**
 * Base schema for all users in the system.
 * Uses a discriminator key `role` to differentiate between user types.
 * PRIMARY INDEX: SBU_ID (unique numeric identifier) - THE primary identifier for all user operations
 * SECONDARY INDICES: _id (ObjectId) - MongoDB internal use only, email (unique), role (for discriminator queries)
 */
const UserSchema = new Schema(
  {
    SBU_ID: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    // Provide a default generic avatar so imports that don't include picture don't fail
    picture: { type: String, required: false, default: "/images/default-avatar.png" },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true, discriminatorKey: "role" },
);

// --- Discriminators ---

// PRIMARY INDEX: inherited from User (_id)
// SECONDARY INDICES: academicRecord (for academic record lookups)
const StudentSchema = new Schema({
  academicRecord: { type: Schema.Types.ObjectId, ref: "AcademicRecord" },
  // For direct mapping from YAML
  AOI: { type: String },
  directAdmit: { type: String },
  college: { type: String, enum: Object.values(CollegeType) },
  degrees: [{ type: String }],
  auditLog: [
    {
      action: { type: String, required: true },
      field: { type: String, required: true },
      previousValue: { type: Schema.Types.Mixed },
      newValue: { type: Schema.Types.Mixed },
      timestamp: { type: Date, required: true },
      performedBy: { type: String, required: true },
      role: { type: String, required: true },
      note: { type: String },
    },
  ],
});

// PRIMARY INDEX: inherited from User (_id)
// SECONDARY INDICES: permissionRequests, incompleteDeadlineRequests (for request management)
const InstructorSchema = new Schema({
  // Key: Semester ID (as a string), Value: Array of CourseSection numeric IDs
  schedules: { type: Map, of: [Number] },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
  incompleteDeadlineRequests: [{ type: Schema.Types.ObjectId, ref: "IncompleteDeadlineRequest" }],
});

// PRIMARY INDEX: inherited from User (_id)
// SECONDARY INDICES: (level, academicUnit), permissionRequests, programDeclarationRequests
const AcademicAdvisorSchema = new Schema({
  level: { type: String, enum: ["university", "college", "department"], required: true },
  academicUnit: { type: [String], required: true },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],

  programDeclarationRequests: [{ type: Schema.Types.ObjectId, ref: "ProgramDeclarationRequest" }],
});

// PRIMARY INDEX: inherited from User (_id)
// SECONDARY INDICES: incompleteDeadlineRequests (for deadline request management)
const RegistrarSchema = new Schema({
  incompleteDeadlineRequests: [{ type: Schema.Types.ObjectId, ref: "IncompleteDeadlineRequest" }],
});

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: gradeEntry, instructor, registrar, (instructor, isApproved)
// TODO: this schema should be moved to another file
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

export const UserModel = model("User", UserSchema);
export const StudentModel = UserModel.discriminator(UserRole.Student, StudentSchema);
export const InstructorModel = UserModel.discriminator(UserRole.Instructor, InstructorSchema);
export const AcademicAdvisorModel = UserModel.discriminator(UserRole.AcademicAdvisor, AcademicAdvisorSchema);
export const RegistrarModel = UserModel.discriminator(UserRole.Registrar, RegistrarSchema);
export const IncompleteDeadlineRequestModel = model("IncompleteDeadlineRequest", IncompleteDeadlineRequestSchema);
