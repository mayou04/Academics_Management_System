import { Schema, model } from "mongoose";
import { UserRole } from "@shared/user";

const defaultProfilePicture = "https://www.gravatar.com/avatar/?d=mp&s=200";

/**
 * Base schema for all users in the system.
 * Uses a discriminator key `role` to differentiate between user types.
 */
const UserSchema = new Schema(
  {
    SBU_ID: { type: Number, required: true, unique: true },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    picture: { type: String, default: defaultProfilePicture },
    role: { type: String, enum: Object.values(UserRole), required: true },
  },
  { discriminatorKey: "role" },
);

// --- Discriminators ---
const StudentSchema = new Schema({
  academicRecord: { type: Schema.Types.ObjectId, ref: "AcademicRecord" },
});

const InstructorSchema = new Schema({
  // Key: Semester ID (as a string), Value: Array of CourseSection numeric IDs
  // TODO: maybe link to the ObjectID instead?
  schedules: { type: Map, of: [Number] },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
  incompleteDeadlineRequests: [{ type: Schema.Types.ObjectId, ref: "IncompleteDeadlineRequest" }],
});

const AcademicAdvisorSchema = new Schema({
  level: { type: String, enum: ["university", "college", "department"], required: true },
  academicUnit: { type: [String], required: true },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],

  programDeclarationRequests: [{ type: Schema.Types.ObjectId, ref: "ProgramDeclarationRequest" }],
});

const RegistrarSchema = new Schema({
  incompleteDeadlineRequests: [{ type: Schema.Types.ObjectId, ref: "IncompleteDeadlineRequest" }],
});

export const UserModel = model("User", UserSchema);
export const StudentModel = UserModel.discriminator(UserRole.Student, StudentSchema);
export const InstructorModel = UserModel.discriminator(UserRole.Instructor, InstructorSchema);
export const AcademicAdvisorModel = UserModel.discriminator(UserRole.AcademicAdvisor, AcademicAdvisorSchema);
export const RegistrarModel = UserModel.discriminator(UserRole.Registrar, RegistrarSchema);
