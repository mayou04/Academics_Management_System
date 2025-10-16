import { z } from "./zod-setup";
import { AcademicRecordZodSchema } from "./academicRecord.types";

/** Defines the different types of users in the system. */
export enum UserRole {
  Student = "Student",
  Instructor = "Instructor",
  Registrar = "Registrar",
  AcademicAdvisor = "AcademicAdvisor",
}

export const BaseUserZodSchema = z.object({
  id: z.string(),
  SBU_ID: z.number(),
  name: z.string(),
  email: z.string().email(),
  // TODO: update this to remove nullable() and optional(). this should always exist?
  picture: z.string().optional().nullable(),
  role: z.nativeEnum(UserRole),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

// Student
const StudentZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Student),
  academicRecord: AcademicRecordZodSchema.optional(),
});

// Instructor
const InstructorZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Instructor),
  schedules: z.record(z.string(), z.array(z.any())), // Replace z.any() with your CourseSection Zod schema
  permissionRequests: z.array(z.any()), // Replace z.any() with your CoursePermission Zod schema
});

// AcademicAdvisor
const AcademicAdvisorZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.AcademicAdvisor),
  level: z.enum(["university", "college", "department"]),
  academicUnit: z.string(),
  permissionRequests: z.array(z.any()), // Replace z.any() with your CoursePermission Zod schema
});

// Registrar
const RegistrarZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Registrar),
});

// Discriminated union
export const UserZodSchema = z.discriminatedUnion("role", [
  StudentZodSchema,
  InstructorZodSchema,
  AcademicAdvisorZodSchema,
  RegistrarZodSchema,
]);

export type BaseUser = z.infer<typeof BaseUserZodSchema>;
export type User = z.infer<typeof UserZodSchema>;
export type Student = z.infer<typeof StudentZodSchema>;
export type Instructor = z.infer<typeof InstructorZodSchema>;
export type AcademicAdvisor = z.infer<typeof AcademicAdvisorZodSchema>;
export type Registrar = z.infer<typeof RegistrarZodSchema>;
