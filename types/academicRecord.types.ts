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
export const UniversityRequirementZodSchema = z.object({
  _id: z.string(), // ObjectId
  type: z.enum(["SBC", "CREDITS_TOTAL"]),
  requisite: RequisiteZodSchema,
});

/** Represents a formal waiver for an academic requirement */
export const WaiverZodSchema = z.object({
  _id: z.string(), // ObjectId
  type: z.nativeEnum(WaiverType),
  description: z.string(),
  grantedByUser: z.number().optional(), // SBU_ID of user
  grantedAt: z.date(),
  note: z.string().optional(),
  target: z.any().optional(), // Mixed type - the thing being waived
  // For degree requirement waivers
  courseId: z.string().optional(), // e.g., "CSE 214"
  credits: z.number().optional(),
  grade: z.string().optional(),
});

/** Represents a student's declared academic program (e.g., major, minor) */
export const ProgramZodSchema = z.object({
  _id: z.string(), // ObjectId
  type: z.nativeEnum(ProgramType),
  name: z.string(),
  programCode: z.string().optional(),
  degree: z.string().optional(), // e.g., "BS", "BA"
  admissionRequisite: RequisiteZodSchema.optional(),
  degreeRequisite: RequisiteZodSchema,
  effectiveSemester: z.number(), // Reference to semesterId
  waivers: z.array(z.union([z.lazy(() => WaiverZodSchema), z.string()])).optional(),
  college: z.nativeEnum(CollegeType),
});

/** Request for program declaration approval */
export const ProgramDeclarationRequestZodSchema = z.object({
  _id: z.string(), // ObjectId
  student: z.string().optional(), // ObjectId reference to User
  program: z.union([z.lazy(() => ProgramZodSchema), z.string()]).optional(),
  effectiveSemester: z.number(), // Reference to semesterId
  isApproved: z.boolean(),
  approvals: z.record(z.string(), z.boolean()), // Map of approval key to boolean
  status: z.nativeEnum(RequestStatus), // Pending, Approved, or Denied
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

/** Represents a hold placed on a student's account */
export const AccountHoldZodSchema = z.object({
  _id: z.string(), // ObjectId
  type: z.nativeEnum(HoldType),
  description: z.string(),
  placedByUser: z.number().optional(), // SBU_ID of user
  placedAt: z.date(),
  department: z.string(),
  note: z.string().optional(),
});

/** Represents an entry in a student's audit log */
export const LogEntryZodSchema = z.object({
  _id: z.string(), // ObjectId
  action: z.nativeEnum(LogAction),
  note: z.string().optional(),
  performingUser: z.string().optional(), // ObjectId reference to User
  student: z.string().optional(), // ObjectId reference to User
  target: z.any().optional(), // Mixed type - the thing being acted upon
});

/** Represents a student's enrollment in a single course for a given semester */
export const StudentSemesterEntryZodSchema = z.object({
  _id: z.string(), // ObjectId
  courseSection: z.union([z.lazy(() => CourseSectionZodSchema), z.string()]).optional(), // Can be populated or just ObjectId
  status: z.nativeEnum(EnrollmentStatus),
  gradeSymbol: z.string().optional(), // Reference to Grade
  workload: z.number().optional(),
  waitlistPosition: z.number().optional(),
  waivers: z.array(z.union([z.lazy(() => WaiverZodSchema), z.string()])).optional(),
  timeConflictRequest: z.string().optional(), // ObjectId reference to CoursePermission
  class: z.string().optional(),
  university: z.string().optional(),
  // The "Memory" of the system - approval pipeline overrides
  overrides: z
    .object({
      prerequisites: z
        .object({
          isWaived: z.boolean().optional(),
          waivedBy: z.string().optional(), // ObjectId reference to User
          waivedAt: z.date().optional(),
        })
        .optional(),
      timeConflict: z
        .object({
          // Master flag - true ONLY when all 3 approvals below are true
          isWaived: z.boolean().optional(),
          // Slot 1: Instructor of the course they want to ADD
          newSectionApproval: z
            .object({
              isApproved: z.boolean().optional(),
              approverId: z.string().optional(), // ObjectId reference to User
              date: z.date().optional(),
            })
            .optional(),
          // Slot 2: Instructor of the course they already HAVE (conflicting)
          conflictingSectionApproval: z
            .object({
              isApproved: z.boolean().optional(),
              approverId: z.string().optional(), // ObjectId reference to User
              date: z.date().optional(),
            })
            .optional(),
          // Slot 3: Department Advisor
          advisorApproval: z
            .object({
              isApproved: z.boolean().optional(),
              approverId: z.string().optional(), // ObjectId reference to User
              date: z.date().optional(),
            })
            .optional(),
        })
        .optional(),
      deptPermission: z
        .object({
          isGranted: z.boolean().optional(),
          grantedBy: z.string().optional(), // ObjectId reference to User
          grantedAt: z.date().optional(),
        })
        .optional(),
    })
    .optional(),
  // Metadata for Advisors/Instructors
  detectedErrors: z.array(z.string()).optional(),
  conflictingSectionId: z.string().optional(), // ObjectId reference to CourseSection
  // Audit trail for pipeline
  pipelineHistory: z
    .array(
      z.object({
        status: z.nativeEnum(EnrollmentStatus),
        timestamp: z.date(),
        reason: z.string().optional(),
      }),
    )
    .optional(),
});

/** Represents a student's academic performance and enrollment in a single semester */
export const StudentSemesterZodSchema = z.object({
  _id: z.string(), // ObjectId
  termGpa: z.number(),
  credits: z.number(),
  courses: z.array(z.union([z.lazy(() => StudentSemesterEntryZodSchema), z.string()])).optional(),
  semester: z.number(), // Reference to Semester
  permissions: z.array(z.string()).optional(), // Array of ObjectId references to CoursePermission
  cumulativeGpa: z.number().optional(), // Snapshot at this point
  cumulativeAttemptedCredits: z.number().optional(), // Snapshot at this point
  cumulativeEarnedCredits: z.number().optional(), // Snapshot at this point
});

/** Represents the complete academic record for a single student */
export const AcademicRecordZodSchema = z.object({
  _id: z.string(), // ObjectId
  programs: z.array(z.union([z.lazy(() => ProgramZodSchema), z.string()])).optional(),
  plannedPrograms: z.array(z.union([z.lazy(() => ProgramZodSchema), z.string()])).optional(),
  completedSemesters: z.array(z.union([z.lazy(() => StudentSemesterZodSchema), z.string()])).optional(),
  cumulativeGpa: z.number(),
  cumulativeAttemptedCredits: z.number(),
  cumulativeEarnedCredits: z.number(),
  college: z.string().optional(),
  graduationTerm: z.number(), // Reference to Semester
  plannedSchedules: z.array(z.union([z.lazy(() => StudentSemesterZodSchema), z.string()])).optional(),
  standing: z.nativeEnum(Standing),
  accountHolds: z.array(z.union([z.lazy(() => AccountHoldZodSchema), z.string()])).optional(),
  auditLog: z.array(z.union([z.lazy(() => LogEntryZodSchema), z.string()])).optional(),
  degreeRequirementWaivers: z.array(z.union([z.lazy(() => WaiverZodSchema), z.string()])).optional(),
  programDeclarationRequests: z
    .array(z.union([z.lazy(() => ProgramDeclarationRequestZodSchema), z.string()]))
    .optional(),
  waivedTimeConflicts: z.array(z.union([z.lazy(() => WaiverZodSchema), z.string()])).optional(),
  // Import support fields
  universityEntry: z.number(), // semesterId (number)
  AOI: z.string(),
  directAdmit: z.string(),
  declaredMajors: z.array(z.string()).optional(),
  declaredMinors: z.array(z.string()).optional(),
  plannedMajors: z.array(z.string()).optional(),
  plannedMinors: z.array(z.string()).optional(),
  degrees: z.array(z.string()).optional(), // e.g., ["BS", "BA"]
  majorRequirementVersions: z.array(z.any()).optional(),
  minorRequirementVersions: z.array(z.any()).optional(),
  plannedMajorRequirementVersions: z.array(z.any()).optional(),
  plannedMinorRequirementVersions: z.array(z.any()).optional(),
});

/** Request for extending an incomplete grade deadline */
export const IncompleteDeadlineRequestZodSchema = z.object({
  _id: z.string(), // ObjectId
  gradeEntry: z.string().optional(), // ObjectId reference to GradeEntry
  newDeadline: z.date(),
  justification: z.string(),
  instructor: z.string().optional(), // ObjectId reference to User
  isApproved: z.boolean(),
  registrar: z.string().optional(), // ObjectId reference to User
  approvedAt: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type UniversityRequirement = z.infer<typeof UniversityRequirementZodSchema>;
export type Program = z.infer<typeof ProgramZodSchema>;
export type ProgramDeclarationRequest = z.infer<typeof ProgramDeclarationRequestZodSchema>;
export type Waiver = z.infer<typeof WaiverZodSchema>;
export type AccountHold = z.infer<typeof AccountHoldZodSchema>;
export type LogEntry = z.infer<typeof LogEntryZodSchema>;
export type StudentSemesterEntry = z.infer<typeof StudentSemesterEntryZodSchema>;
export type StudentSemester = z.infer<typeof StudentSemesterZodSchema>;
export type AcademicRecord = z.infer<typeof AcademicRecordZodSchema>;
export type IncompleteDeadlineRequest = z.infer<typeof IncompleteDeadlineRequestZodSchema>;
/** Deprecated: cumulativeCredits (use cumulativeAttemptedCredits and cumulativeEarnedCredits instead) */
export type AcademicRecordDeprecated = Omit<AcademicRecord, "cumulativeCredits"> & {
  cumulativeAttemptedCredits: number;
  cumulativeEarnedCredits: number;
};
