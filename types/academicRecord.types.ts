// Placeholder Zod schema for compatibility with legacy imports
export const AcademicRecordZodSchema = z.object({});
import { z } from "zod";
import { RequisiteZodSchema } from "./requisite.types";
import { CourseSectionZodSchema } from "./course.types";
import { RequestStatus } from "../shared/request";
import { Standing, ProgramType, CollegeType } from "../shared/academic";
import { EnrollmentStatus } from "../shared/course";
import { WaiverType } from "../backend/src/requisites/requisite.types";
import { HoldType } from "../backend/src/holds/hold.types";
import { LogAction } from "../backend/src/audit-log/log.types";

/** University-wide requirements (SBC, total credits, etc.) */
export type UniversityRequirement = {
  type: "SBC" | "CREDITS_TOTAL";
  requisite: typeof RequisiteZodSchema; // Replace with actual Requisite type if available
};

/** Represents a formal waiver for an academic requirement */
export type Waiver = {
  type: WaiverType;
  description: string;
  grantedByUser?: number; // SBU_ID of user
  grantedAt: Date;
  note?: string;
  target?: object; // The thing being waived (populated as object)
};

/** Represents a student's declared academic program (e.g., major, minor) */
export type Program = {
  type: ProgramType;
  name: string;
  programCode?: string;
  admissionRequisite?: import("./requisite.types").Requisite;
  degreeRequisite: import("./requisite.types").Requisite;
  effectiveSemester: number;
  waivers?: Waiver[];
  college: CollegeType;
};

/** Request for program declaration approval */
export type ProgramDeclarationRequest = {
  student?: string; // SBU_ID or user identifier
  program?: Program;
  effectiveSemester: number;
  isApproved: boolean;
  approvals: Record<string, boolean>;
  status: RequestStatus;
  createdAt?: Date;
  updatedAt?: Date;
};

/** Represents a hold placed on a student's account */
export type AccountHold = {
  type: HoldType;
  description: string;
  placedByUser?: number; // SBU_ID of user
  placedAt: Date;
  department: string;
  note?: string;
};

/** Represents an entry in a student's audit log */
export type LogEntry = {
  action: LogAction;
  note?: string;
  performingUser?: string; // SBU_ID or user identifier
  student?: string; // SBU_ID or user identifier
  target?: object; // The thing being acted upon (populated as object)
};

/** Represents a student's enrollment in a single course for a given semester */
export type StudentSemesterEntry = {
  courseSection?: typeof CourseSectionZodSchema; // Replace with actual CourseSection type if available
  status: EnrollmentStatus;
  gradeSymbol?: string;
  workload?: number;
  waitlistPosition?: number;
  waivers?: Waiver[];
  timeConflictRequest?: string;
  class?: string;
  university?: string;
};

/** Represents a student's academic performance and enrollment in a single semester */
export type StudentSemester = {
  termGpa: number;
  credits: number;
  courses?: StudentSemesterEntry[];
  semester: number;
  permissions?: string[];
  cumulativeGpa?: number;
  cumulativeCredits?: number;
};

/** Represents the complete academic record for a single student */
export type AcademicRecord = {
  programs?: Program[];
  plannedPrograms?: Program[];
  completedSemesters?: StudentSemester[];
  cumulativeGpa: number;
  cumulativeCredits: number;
  college?: string;
  graduationTerm: number;
  plannedSchedules?: StudentSemester[];
  standing: Standing;
  accountHolds?: AccountHold[];
  auditLog?: LogEntry[];
  degreeRequirementWaivers?: Waiver[];
  programDeclarationRequests?: ProgramDeclarationRequest[];
  waivedTimeConflicts?: Waiver[];
  universityEntry: number;
  AOI: string;
  directAdmit: string;
  declaredMajors?: string[];
  declaredMinors?: string[];
  plannedMajors?: string[];
  plannedMinors?: string[];
  degrees?: string[];
  majorRequirementVersions?: unknown[];
  minorRequirementVersions?: unknown[];
  plannedMajorRequirementVersions?: unknown[];
  plannedMinorRequirementVersions?: unknown[];
};

/** Request for extending an incomplete grade deadline */
export type IncompleteDeadlineRequest = {
  gradeEntry?: string;
  newDeadline: Date;
  justification: string;
  instructor?: string;
  isApproved: boolean;
  registrar?: string;
  approvedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
};
