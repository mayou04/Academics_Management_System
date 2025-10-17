import { z } from "./zod-setup";
import { StudentSemesterZodSchema } from "./academicRecord.types";

/** Represents a student's multi-semester academic plan */
export const PlanZodSchema = z.object({
  _id: z.string(), // ObjectId
  student: z.string().optional(), // ObjectId reference to User
  name: z.string(),
  semesters: z.array(z.union([StudentSemesterZodSchema, z.string()])).optional(),
  graduationTerm: z.number(), // Reference to Semester
  workloadLimits: z.record(z.string(), z.number()), // Map of semester ID to max credits
  desiredCourses: z.array(z.string()).optional(), // Array of course codes
  avoidedCourses: z.array(z.string()).optional(), // Array of course codes
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type Plan = z.infer<typeof PlanZodSchema>;
