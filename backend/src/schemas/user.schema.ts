import { Schema, model } from "mongoose";
import { schemaOptions } from "@/schemas/common";
import { UserRole } from "@/types/enums";

/**
 * Base schema for all users in the system.
 * Uses a discriminator key `role` to differentiate between user types.
 * PRIMARY INDEX: _id (ObjectId) - auto-generated
 * SECONDARY INDICES: email (unique), role (for discriminator queries)
 */
const UserSchema = new Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    role: {
      type: String,
      enum: Object.values(UserRole),
      required: true,
    },
  },
  { ...schemaOptions, discriminatorKey: "role" },
);

// --- Discriminators ---

// PRIMARY INDEX: inherited from User (_id)
// SECONDARY INDICES: academicRecord (for academic record lookups)
const StudentSchema = new Schema({
  academicRecord: { type: Schema.Types.ObjectId, ref: "AcademicRecord" },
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
  academicUnit: { type: String, required: true },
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
  schemaOptions,
);

export const User = model("User", UserSchema);
export const Student = User.discriminator(UserRole.Student, StudentSchema);
export const Instructor = User.discriminator(UserRole.Instructor, InstructorSchema);
export const AcademicAdvisor = User.discriminator(UserRole.AcademicAdvisor, AcademicAdvisorSchema);
export const Registrar = User.discriminator(UserRole.Registrar, RegistrarSchema);
export const IncompleteDeadlineRequest = model("IncompleteDeadlineRequest", IncompleteDeadlineRequestSchema);
