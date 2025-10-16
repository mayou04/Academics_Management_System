import { z } from "./zod-setup";

// Placeholder enums/types for ProgramType, Term, Requisite, etc.
const ProgramTypeZodSchema = z.string();
const RequisiteZodSchema = z.any();
const TermZodSchema = z.string();

export const ProgramZodSchema = z.object({
  id: z.number(),
  type: ProgramTypeZodSchema,
  name: z.string(),
  requisite: RequisiteZodSchema,
});

export const SemesterZodSchema = z.object({
  id: z.number(),
  term: TermZodSchema,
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

// Placeholders for StudentSemester, Standing, AccountHold, LogEntry
const StudentSemesterZodSchema = z.any();
const StandingZodSchema = z.any();
const AccountHoldZodSchema = z.any();
const LogEntryZodSchema = z.any();

export const AcademicRecordZodSchema = z.object({
  id: z.string(),
  programs: z.array(ProgramZodSchema),
  completedSemesters: z.array(StudentSemesterZodSchema),
  cumulativeGpa: z.number(),
  cumulativeCredits: z.number(),
  graduationTerm: SemesterZodSchema,
  plannedSchedules: z.array(StudentSemesterZodSchema),
  standing: StandingZodSchema,
  accountHolds: z.array(AccountHoldZodSchema),
  auditLogs: z.array(LogEntryZodSchema),
});

export type Program = z.infer<typeof ProgramZodSchema>;
export type Semester = z.infer<typeof SemesterZodSchema>;
export type AcademicRecord = z.infer<typeof AcademicRecordZodSchema>;
