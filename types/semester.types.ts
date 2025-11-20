import { z } from "zod";
import { Term } from "@shared/_legacy";

/** Represents a specific academic term (semester) */
export const SemesterZodSchema = z.object({
  _id: z.string(), // object ID
  semesterId: z.number(),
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
});

export type Semester = z.infer<typeof SemesterZodSchema>;
