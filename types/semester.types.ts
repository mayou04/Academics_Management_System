import { Term } from "@shared/utils/semester.utils";
import { z } from "zod";
import { Standing } from "../shared/academic";

const OptionalDateString = z.string().optional().or(z.literal(""));
const NullableDate = z.preprocess((arg) => {
  // If it's a string and empty, return null/undefined so Zod skips date coercion
  if (typeof arg === "string" && arg.trim() === "") {
    return null;
  }
  return arg;
}, z.coerce.date().nullish());

// Validation for a single window (Start/End)
const WindowShape = {
  startDate: OptionalDateString,
  endDate: OptionalDateString,
  // startDate: z.string().min(1, "Start date is required"),
  // endDate: z.string().min(1, "End date is required"),
};

// Validation for a single window (HTML Input friendly)
const FormWindowSchema = z.object(WindowShape).refine(
  (data) => {
    if (data.startDate && data.endDate) {
      return new Date(data.startDate) < new Date(data.endDate);
    }
    return true; // Pass if empty
  },
  {
    message: "End date must be after start date",
    path: ["endDate"],
  },
);

// Validation for a single Standing Rule in the FORM
export const EnrollmentDateFormSchema = z.object({
  standing: z.nativeEnum(Standing),
  priorityCreditThreshold: z.coerce.number().min(0),
  highPriorityWindow: FormWindowSchema,
  lowPriorityWindow: FormWindowSchema,
});

// The Full Form Schema
export const EnrollmentFormSchema = z.object({
  year: z.coerce.number().min(2020).max(2099),
  term: z.nativeEnum(Term),
  semesterId: z.number(),
  enrollmentDates: z.array(EnrollmentDateFormSchema),
});

// Validation for the API response (Coerces strings to real Date objects)
// export const EnrollmentDateZodSchema = z.object({
//   standing: z.nativeEnum(Standing),
//   priorityCreditThreshold: z.number(),
//   highPriorityWindow: z.object({
//     startDate: z.coerce.date(),
//     endDate: z.coerce.date(),
//   }),
//   lowPriorityWindow: z.object({
//     startDate: z.coerce.date(),
//     endDate: z.coerce.date(),
//   }),
// });

export const EnrollmentDateZodSchema = z.object({
  standing: z.nativeEnum(Standing),
  priorityCreditThreshold: z.number(),
  highPriorityWindow: z.object({
    startDate: NullableDate,
    endDate: NullableDate,
  }),
  lowPriorityWindow: z.object({
    startDate: NullableDate,
    endDate: NullableDate,
  }),
});

export const SemesterZodSchema = z.object({
  semesterId: z.number(),
  majorMinorChangeStart: z.coerce.date(),
  majorMinorChangeEnd: z.coerce.date(),
  // semesterStart: z.coerce.date(),
  semesterEnd: z.coerce.date(),
  courseWithdrawalEnd: z.coerce.date(),
  waitlistProcessEnd: z.coerce.date(),
  waitlistDate: z.coerce.date(),
  GPNCSelectionEnd: z.coerce.date(),
  // lateRegistration: z.coerce.date(),
  advancedRegistrationBegins: z.coerce.date(),
  enrollmentDates: z.array(EnrollmentDateZodSchema),
});

export type EnrollmentDate = z.infer<typeof EnrollmentDateZodSchema>;
export type Semester = z.infer<typeof SemesterZodSchema>;
export type EnrollmentFormValues = z.infer<typeof EnrollmentFormSchema>;
