import { z } from "./zod-setup";
import { CollegeType, UserRole } from "./enums";
import { AcademicRecordZodSchema } from "./academicRecord.types";

/** Base schema for all users in the system */
export const BaseUserZodSchema = z.object({
  _id: z.string(), // ObjectId
  SBU_ID: z.number(),
  name: z.string(),
  email: z.string().email(),
  picture: z.string(),
  role: z.nativeEnum(UserRole),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

/** Student-specific fields */
const StudentZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Student),
  academicRecord: z.union([AcademicRecordZodSchema, z.string()]).optional(),
  // Import support fields
  AOI: z.string().optional(),
  directAdmit: z.string().optional(),
  college: z.nativeEnum(CollegeType).optional(),
  degrees: z.array(z.string()).optional(),
  auditLog: z
    .array(
      z.object({
        action: z.string(),
        field: z.string(),
        previousValue: z.any().optional(),
        newValue: z.any().optional(),
        timestamp: z.string(),
        performedBy: z.string(),
        role: z.string(),
        note: z.string().optional(),
      }),
    )
    .optional(),
});

/** Instructor-specific fields */
const InstructorZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Instructor),
  schedules: z.record(z.string(), z.array(z.number())), // Map of semester ID to array of class numbers
  permissionRequests: z.array(z.string()).optional(), // Array of ObjectId references to CoursePermission
  incompleteDeadlineRequests: z.array(z.string()).optional(), // Array of ObjectId references
});

/** Academic Advisor-specific fields */
const AcademicAdvisorZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.AcademicAdvisor),
  level: z.enum(["university", "college", "department"]),
  academicUnit: z.array(z.string()),
  permissionRequests: z.array(z.string()).optional(), // Array of ObjectId references
  programDeclarationRequests: z.array(z.string()).optional(), // Array of ObjectId references
});

/** Registrar-specific fields */
const RegistrarZodSchema = BaseUserZodSchema.extend({
  role: z.literal(UserRole.Registrar),
  incompleteDeadlineRequests: z.array(z.string()).optional(), // Array of ObjectId references
});

/** Discriminated union of all user types */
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
