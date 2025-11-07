import { z } from "./zod-setup";
import { Term } from "./enums";

/** Represents a specific academic term (semester) */
export const SemesterZodSchema = z.object({
  _id: z.string(), // object ID
  semesterId: z.number(), // Numeric semester ID (format: 1XXY, e.g., 1258 for Fall 2025)
  term: z.nativeEnum(Term),

  year: z.number(),
  majorMinorChangeStart: z.date(),
  majorMinorChangeEnd: z.date(),
  semesterStart: z.date(),
  semesterEnd: z.date(),
  courseWithdrawalEnd: z.date(),
  waitlistProcessEnd: z.date(),
  waitlistDate: z.date(),
  GPNCSelectionEnd: z.date(),
  lateRegistration: z.date(),
  advancedRegistrationBegins: z.date(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type Semester = z.infer<typeof SemesterZodSchema>;
