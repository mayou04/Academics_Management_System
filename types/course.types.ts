import { z } from "./zod-setup";
import { RequisiteZodSchema } from "./requisite.types";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus, Term } from "./enums";

/** Represents a course entry in the university's official catalog */
export const CourseZodSchema = z.object({
  _id: z.string(),
  courseCode: z.string(), // Course code like "CSE300"
  department: z.string(),
  number: z.number(),
  credits: z.number(),
  requisite: RequisiteZodSchema,
  sbcs: z.array(z.string()),
  name: z.string(),
  description: z.string(),
  antirequisites: z.string().optional(),
  prerequisites: z.string().optional(),
  corequisites: z.string().optional(),
  advisoryPrerequisites: z.string().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type Course = z.infer<typeof CourseZodSchema>;

/** Represents a physical location for a course section meeting */
export const LocationZodSchema = z.object({
  _id: z.string(), // ObjectId
  building: z.string(),
  room: z.string(),
  capacity: z.number(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type Location = z.infer<typeof LocationZodSchema>;

/** Meeting time and location for a course section */
export const MeetingTimeZodSchema = z.object({
  timeStart: z.date(),
  timeEnd: z.date(),
  weekdays: z.array(z.nativeEnum(DayOfWeek)),
  location: z.union([z.lazy(() => LocationZodSchema), z.string()]).optional(),
});

export type MeetingTime = z.infer<typeof MeetingTimeZodSchema>;

/** Represents the final grade for a specific student in a course section */
export const GradeEntryZodSchema = z.object({
  _id: z.string(), // ObjectId
  student: z.string().optional(), // ObjectId reference to User
  studentSemesterEntry: z.string().optional(), // ObjectId reference to StudentSemesterEntry
  incompleteDeadline: z.date().optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type GradeEntry = z.infer<typeof GradeEntryZodSchema>;

/** Represents a specific offering of a course in a given semester */
export const CourseSectionZodSchema: z.ZodTypeAny = z.object({
  _id: z.string(),
  classNbr: z.number(),
  semester: z.number(),
  course: z.union([z.lazy(() => CourseZodSchema), z.string()]).optional(),
  sectionNumber: z.number(),
  type: z.nativeEnum(CourseSectionType),
  gradeEntries: z.array(z.union([z.lazy(() => GradeEntryZodSchema), z.string()])).optional(),
  meetingTimes: z.array(MeetingTimeZodSchema),
  associatedSections: z.array(z.union([z.lazy(() => CourseSectionZodSchema), z.string()])).optional(),
  instructionMode: z.nativeEnum(InstructionMode),
  courseStatus: z.nativeEnum(CourseStatus),
  instructors: z.array(z.string()).optional(),
  waitlist: z.array(z.string()).optional(),
  waitlistCapacity: z.number(),
  capacity: z.number(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type CourseSection = z.infer<typeof CourseSectionZodSchema>;

/** Represents a Stony Brook Curriculum (SBC) general education requirement */
export const SBCZodSchema = z.object({
  _id: z.string(), // SBC code like "TECH"
  sbc: z.string(),
  fullName: z.string(),
  createdAt: z.date().optional(),
});

export type SBC = z.infer<typeof SBCZodSchema>;

/** Represents the properties of a grade */
export const GradeZodSchema = z.object({
  symbol: z.string(), // Grade symbol like "A", "C+"
  gpaValue: z.number(),
  isPassing: z.boolean(),
  includeInGpa: z.boolean(),
  updatedAt: z.date().optional(),
});

export type Grade = z.infer<typeof GradeZodSchema>;

/** Represents a named group of courses (e.g., "APPROVED_NATURAL_SCIENCES") */
export const CourseGroupZodSchema = z.object({
  _id: z.string(), // Unique group name
  name: z.string(),
  description: z.string(),
  courseIds: z.array(z.union([z.lazy(() => CourseZodSchema), z.string()])).optional(),
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type CourseGroup = z.infer<typeof CourseGroupZodSchema>;

/** Represents a student's request for special permission to enroll in a course section */
export const CoursePermissionZodSchema = z.object({
  _id: z.string(), // ObjectId
  section: z.union([z.lazy(() => CourseSectionZodSchema), z.string()]).optional(),
  student: z.string().optional(), // ObjectId reference to User
  conflictingSection: z.union([z.lazy(() => CourseSectionZodSchema), z.string()]).optional(),
  approvals: z.record(z.string(), z.boolean()), // Map of user ID to boolean
  createdAt: z.date().optional(),
  updatedAt: z.date().optional(),
});

export type CoursePermission = z.infer<typeof CoursePermissionZodSchema>;

// ApiResponse for Course Section Catalog
// Only for the user search catalog
// Another type is needed for registrar, to give more details
export type ApiCourseSectionCatalog = {
  classNumber: number;
  semester: {
    term: Term;
    year: number;
  };
  course: {
    code: string;
    department: string;
    number: number;
    name: string; // Added - actually returned by API
    description?: string; // Added - actually returned by API
    sbcs?: string[]; // Added - actually returned by API
  };
  section: {
    code: string; // e.g. L01, 90
    type: CourseSectionType;
    instructors: string[]; // instructor names
    startDate: Date;
    endDate: Date;
  };
  meeting: {
    mode: InstructionMode;
    days: DayOfWeek[];
    startTime: Date;
    endTime: Date;
    location: {
      building: string;
      room: string;
    };
  };
  enrollment: {
    status: CourseStatus;
    waitlistCount: number;
    waitlistCapacity: number;
  };
};

export type ApiCourseSectionCatalogGroupedByCourse = {
  courseCode: string;
  department: string;
  number: number;
  description: string;
  sbcs: string[];
  sections: Omit<ApiCourseSectionCatalog, "course">[];
};

/**
 * Enhanced course section data for instructor page view and roster views
 * Used by instructors, registrars, and advisors to view/manage class rosters
 * Includes additional details not needed in course search catalog
 */
export type ApiCourseSectionRoster = {
  classNumber: number;
  semester: {
    term: Term;
    year: number;
  };
  course: {
    code: string;
    department: string;
    number: number;
    name: string;
    credits: number;
  };
  section: {
    code: string; // e.g. L01, 90
    type: CourseSectionType;
    number: number;
    instructors: string[]; // instructor names
  };
  meeting: {
    mode: InstructionMode;
    times: {
      days: DayOfWeek[];
      startTime: Date;
      endTime: Date;
    }[];
    location: {
      building: string;
      room: string;
    };
  };
  enrollment: {
    capacity: number;
    enrolled: number;
    waitlisted: number;
    waitlistCapacity: number;
    status: CourseStatus;
  };
};

/**
 * Student information as displayed in a roster
 */
export type ApiRosterStudent = {
  _id: string;
  SBU_ID: number;
  name: string;
  email: string;
  gradeSymbol?: string;
  gradeEntryId: string;
};
