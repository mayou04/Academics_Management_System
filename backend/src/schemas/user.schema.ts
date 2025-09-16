import { Schema, model, InferSchemaType } from "mongoose";
import { schemaOptions } from "@/schemas/common";
import { UserRole } from "@/types/enums";

/**
 * Base schema for all users in the system.
 * Uses a discriminator key `role` to differentiate between user types.
 */
const UserSchema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  role: {
    type: String,
    enum: Object.values(UserRole),
    required: true
  },
}, { ...schemaOptions, discriminatorKey: "role" });


// --- Discriminators ---

const StudentSchema = new Schema({
  academicRecord: { type: Schema.Types.ObjectId, ref: "AcademicRecord" },
});

const InstructorSchema = new Schema({
  // Key: Semester ID (as a string), Value: Array of CourseSection numeric IDs
  schedules: { type: Map, of: [Number] },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
});

const AcademicAdvisorSchema = new Schema({
  level: { type: String, enum: ["university", "college", "department"], required: true },
  academicUnit: { type: String, required: true },
  permissionRequests: [{ type: Schema.Types.ObjectId, ref: "CoursePermission" }],
});

const RegistrarSchema = new Schema({});

export const User = model("User", UserSchema);
export const Student = User.discriminator(UserRole.Student, StudentSchema);
export const Instructor = User.discriminator(UserRole.Instructor, InstructorSchema);
export const AcademicAdvisor = User.discriminator(UserRole.AcademicAdvisor, AcademicAdvisorSchema);
export const Registrar = User.discriminator(UserRole.Registrar, RegistrarSchema);