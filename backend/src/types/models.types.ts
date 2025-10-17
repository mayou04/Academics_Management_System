import type { Requisite } from "@/requisites/requisite.types";
import {
  Term,
  UserRole,
  Standing,
  EnrollmentStatus,
  CourseSectionType,
  DayOfWeek,
  InstructionMode,
  CourseStatus,
  ProgramType,
} from "@/types/enums";

//---------------------------------------------

//#region Core Models
/**
 * Represents a course entry in the university's official catalog.
 */
export interface Course {
  /** The unique identifier for the course. @example "CSE300" */
  id: string;

  /** The department the course belongs to. @example "CSE" */
  department: string;

  /** The catalog number of the course. @example 300 */
  number: number;

  /** The number of credits the course is worth. */
  credits: number;

  /** The structured AST (Abstract Syntax Tree) for validating all requisites. */
  requisite: Requisite;

  /** A list of Stony Brook Curriculum requirement IDs this course satisfies. */
  sbcs: string[];

  /** The official name of the course. */
  name: string;

  /** A detailed description of the course content. */
  description: string;

  /** A human-readable string describing anti-requisites, for display purposes only. */
  antirequisites: string;

  /** A human-readable string describing prerequisites, for display purposes only. */
  prerequisites: string;

  /** A human-readable string describing corequisites, for display purposes only. */
  corequisites: string;

  /** A human-readable string describing advisoryPrerequisites, for display purposes only. */
  advisoryPrerequisites: string;
  /** The term this course catalog entry is for. */
  term?: string;
  /** The subject/department code (e.g., 'BIO', 'CSE'). */
  subject?: string;
  /** When the course is offered (e.g., 'Fall, Spring'). */
  offered?: string;
  /** Crosslisted info. */
  crosslisted?: string;
  /** Repeatable info. */
  repeatable?: string;
  /** Grading info. */
  grading?: string;
  /** Notes. */
  notes?: string;
}

/**
 * Represents a specific academic term (semester).
 * @deprecated Import from `@/users/academicRecord.types.ts` instead
 */
export interface Semester {
  /** The unique numeric identifier for the semester. */
  id: number;

  /** The name of the term (e.g., Fall, Spring). */
  term: Term;

  /** The calendar year of the term. @example 2025 */
  year: number;

  /** The date when students can begin changing their major/minor. */
  majorMinorChangeStart: Date;

  /** The date when the major/minor change period ends. */
  majorMinorChangeEnd: Date;

  /** The first day of classes for the semester. */
  semesterStart: Date;

  /** The last day of classes for the semester. */
  semesterEnd: Date;

  /** The last day a student can withdraw from a course. */
  courseWithdrawalEnd: Date;

  /** The date when the automated waitlist processing ends. */
  waitlistProcessEnd: Date;

  /** The date when students can begin adding themselves to waitlists. */
  waitlistDate: Date;

  /** The last day a student can select the GPNC (Grade/Pass/No Credit) option. */
  GPNCSelectionEnd: Date;

  /** The date when late registration begins. */
  lateRegistration: Date;

  /** The date when advanced registration for the semester begins. */
  advancedRegistrationBegins: Date;
}

/**
 * Represents the properties of a grade. This is a static "lookup" type.
 */
export interface Grade {
  /** The symbol for the grade. @example "A", "C+", "S" */
  gradeSymbol: string;

  /** The numeric value used for GPA calculations. @example 4.0 */
  gpaValue: number;

  /** A boolean indicating if this grade is considered passing. */
  isPassing: boolean;

  /** A boolean indicating if this grade should be included in GPA calculations. */
  includeInGpa: boolean;
}

/**
 * Represents a Stony Brook Curriculum (SBC) general education requirement.
 */
export interface SBC {
  /** The unique identifier for the SBC. @example "TECH" */
  id: string;

  /** The full name of the SBC. @example "Technology and Society" */
  name: string;
}

/**
 * Represents a physical location for a course section meeting.
 */
export interface Location {
  /** The unique identifier for the location. */
  id: number;

  /** The name or code of the building. @example "New Computer Science" */
  building: string;

  /** The room number.*/
  room: string;

  /** The seating capacity of the room. */
  capacity: number;
}
//#endregion

//---------------------------------------------

//#region User Models
/**
 * Represents the base properties for any user in the system.
 * @deprecated Import from `@/users/user.types.ts` instead
 */
export interface User {
  /** The unique identifier for the user. */
  id: string;

  /** The user's full name. */
  name: string;

  /** The user's email address, used for login and communication. */
  email: string;

  /** The role of the user, which determines their permissions. */
  role: UserRole;
}

/**
 * Represents a user with the Student role.
 * @deprecated Import from `@/users/user.types.ts` instead
 */
export interface Student extends User {
  /** The role discriminator for Students. */
  role: UserRole.Student;

  /** The student's complete academic record. */
  academicRecord: AcademicRecord;
}

/**
 * Represents a user with the Instructor role.
 * @deprecated Import from `@/users/user.types.ts` instead
 */
export interface Instructor extends User {
  /** The role discriminator for Instructors. */
  role: UserRole.Instructor;

  /** A record of course sections the instructor is teaching, keyed by semester ID. */
  schedules: Record<string, CourseSection[]>;

  /** A list of pending course permission requests from students. */
  permissionRequests: CoursePermission[];
}

/**
 * Represents a user with the Academic Advisor role.
 * @deprecated Import from `@/users/user.types.ts` instead
 */
export interface AcademicAdvisor extends User {
  /** The role discriminator for Academic Advisors. */
  role: UserRole.AcademicAdvisor;

  /** The scope of the advisor's responsibilities. */
  level: "university" | "college" | "department";

  /** The specific academic unit the advisor belongs to. @example "College of Engineering and Applied Sciences" */
  academicUnit: string;

  /** A list of pending course permission requests for this advisor's unit. */
  permissionRequests: CoursePermission[];
}

/**
 * Represents a user with the Registrar role, having elevated system permissions.
 * @deprecated Import from `@/users/user.types.ts` instead
 */
export interface Registrar extends User {
  /** The role discriminator for Registrars. */
  role: UserRole.Registrar;
}
//#endregion

//---------------------------------------------

//#region Student-Specific Models
/**
 * Represents the complete academic record for a single student.
 * @deprecated Import from `@/users/academicRecord.types.ts` instead
 */
export interface AcademicRecord {
  /** The unique identifier for the academic record. */
  id: string;

  /** A list of the academic programs the student is enrolled in. */
  programs: Program[];

  /** A list of the past semesters the student has completed. */
  completedSemesters: StudentSemester[];

  /** The student's cumulative GPA. */
  cumulativeGpa: number;

  /** The total number of cumulative credits the student has earned. */
  cumulativeCredits: number;

  /** The semester the student is expected to graduate. */
  graduationTerm: Semester;

  /** A list of the future semester schedules the student has planned. */
  plannedSchedules: StudentSemester[];

  /** The student's academic standing. */
  standing: Standing;

  /** A list of any active holds on the student's account. */
  accountHolds: AccountHold[];

  /** A list of important events in the student's record. */
  auditLogs: LogEntry[];
}

/**
 * Represents a student's declared academic program (e.g., major, minor).
 * @deprecated Import from `@/users/academicRecord.types.ts` instead
 */
export interface Program {
  /** The unique identifier for the program. */
  id: number;

  /** The type of academic program. */
  type: ProgramType;

  /** The name of the program. @example "Computer Science" or "University Scholars" */
  name: string;

  /** The requisite requirements for the program. */
  requisite: Requisite;
}

/**
 * Represents a student's academic performance and enrollment in a single semester.
 */
export interface StudentSemester {
  /** The GPA for this specific term. */
  termGpa: number;

  /** The number of credits taken in this semester. */
  credits: number;

  /** A list of all courses the student was enrolled in during this semester. */
  courseEntries: StudentSemesterEntry[];

  /** The semester this record applies to. */
  semester: Semester;

  /** A list of any special course permissions granted during this semester. */
  permissions: CoursePermission[];
}

/**
 * Represents a student's enrollment in a single course for a given semester.
 */
export interface StudentSemesterEntry {
  /** The unique identifier for this enrollment entry. */
  id: number;

  /** The specific course section. */
  courseSection: CourseSection;

  /** The student's enrollment status in the course. */
  status: EnrollmentStatus;

  /** The symbol of the final grade. Only present if status is "COMPLETED". */
  gradeSymbol?: string;

  /** A student's rating of the course workload. Only present after completion. */
  workload?: number;

  /** Populated if the student"s status is "WAITLISTED'. */
  waitlistPosition?: number;

  /** A list of any special permissions or waivers for this enrollment. */
  waivers?: Waiver[];
}

/**
 * Represents an entry in a student's audit log.
 */
export interface LogEntry {
  /** The unique identifier for the log entry. */
  id: number;

  /** The date and time the log entry was created. */
  timestamp: Date;

  /** The note or description of the logged event. */
  note: string;

  /** The student this log entry belongs to. */
  student: Student;
}

/**
 * Represents a formal waiver for an academic requirement, granted by an
 * authorized user like an academic advisor or registrar.
 */
export interface Waiver {
  /** The unique identifier for the waiver. */
  id: number;

  /** A human-readable description of the specific rule that was waived. */
  description: string;

  /** The user who granted the waiver. */
  grantedByUser: User;

  /** The date and time the waiver was officially granted. */
  grantedAt: Date;

  /** An optional note or reason explaining the justification for the waiver. */
  note?: string;
}

/**
 * Represents a hold placed on a student's account, typically by a department or administrator.
 */
export interface AccountHold {
  /** The unique identifier for the hold. */
  id: number;

  /** A human-readable description of the hold. */
  description: string;

  /** The user who placed the hold. */
  placedByUser: User;

  /** The date and time the hold was placed. */
  placedAt: Date;

  /** The department responsible for resolving the hold. */
  department: string;

  /** An optional note or reason explaining the hold. */
  note?: string;
}
//#endregion

//---------------------------------------------

//#region Course-Specific & Relational Models
/**
 * Represents a specific offering of a course in a given semester.
 */
export interface CourseSection {
  /** The unique 5-digit identifier for this specific section. */
  id: number;

  /** The semester this section is offered in. */
  semester: Semester;

  /** A reference to the course catalog entry for this section. */
  course: Course;

  /** The section number. @example 1 */
  sectionNumber: number;

  /** The type of the section (e.g., Lecture, Lab). */
  type: CourseSectionType;

  /** A list of the final grade entries for all students in the section. */
  gradeEntries: GradeEntry[];

  /** The start time for the class meeting. */
  timeStart: Date;

  /** The end time for the class meeting. */
  timeEnd: Date;

  /** The days of the week the class meets. */
  weekdays: DayOfWeek[];

  /** A reference to the physical location of the class. */
  location: Location;

  /** A list of other sections that are associated with this one. */
  associatedSections: CourseSection[];

  /** The mode of instruction for the course. */
  instructionMode: InstructionMode;

  /** The current enrollment status of the course. */
  courseStatus: CourseStatus;

  /** A list of instructors teaching this section. */
  instructors: Instructor[];

  /** An ordered list of students on the waitlist for this section. */
  waitlist: Student[];
}

/**
 * Represents the final grade for a specific student in a course section.
 */
export interface GradeEntry {
  /** The unique identifier for the grade entry. */
  id: number;

  /** The student receiving the grade. */
  student: Student;

  /** The student's semester entry, which contains the grade object. */
  studentSemesterEntry: StudentSemesterEntry;
}

/**
 * Represents a student's request for special permission to enroll in a course section.
 */
export interface CoursePermission {
  /** A reference to the course section the permission is for. */
  section: CourseSection;

  /** The start time of the requested course section. */
  timeStart: Date;

  /** The end time of the requested course section. */
  timeEnd: Date;

  /** A reference to the student requesting permission. */
  student: Student;

  /** A record of approvals, keyed by the approver's user ID. */
  approvals: Record<string, boolean>;
}
//#endregion

//---------------------------------------------

//#region Planning Models
/**
 * Represents a student's multi-semester academic plan, including all
 * constraints and preferences for the auto-planner.
 */
export interface Plan {
  /** The unique identifier for the plan. */
  id: string;
  /** The student this plan belongs to. */
  student: Student;
  /** The name of the plan, chosen by the student. */
  name: string;

  /** The list of future semesters that make up the plan. */
  semesters: StudentSemester[];

  /** The student's intended graduation term, a key constraint for the auto-planner. */
  graduationTerm: Semester;

  /** A map of semester IDs to their maximum workload limit. */
  workloadLimits: Record<string, number>;

  /** A list of course IDs the student explicitly wants to include in their plan. */
  desiredCourses: string[];

  /** A list of course IDs the student explicitly wants to avoid. */
  avoidedCourses: string[];
}

/**
 * The detailed result of a full plan validation.
 */
export interface PlanValidationResult {
  /** A boolean indicating if the plan is currently valid. */
  isValid: boolean;
  /** A list of reasons why the plan is invalid. */
  errors: string[];
  /** The projected outcome of all degree requirements upon plan completion. */
  degreeAuditResult: DegreeAuditResult;
  /** A list of course IDs in the plan that do not satisfy any specific requirement. */
  nonContributingCourses: string[];
}

/**
 * Represents the final, projected status of a student's degree progress
 * after completing all courses in their plan.
 */
export interface DegreeAuditResult {
  /** The projected cumulative GPA upon completion. */
  projectedGpa: number;
  /** The projected cumulative credits upon completion. */
  projectedCredits: number;
  /** The projected status of each individual requirement. */
  requirementResults: RequirementStatus[];
}

/**
 * Represents the projected status of a single requirement tree.
 */
export interface RequirementStatus {
  /** A description of the requirement, e.g., "Technical Electives". */
  description: string;
  /** The requirement AST that was evaluated. */
  requirement: Requisite;
  /** Whether the requirement is projected to be satisfied. */
  isSatisfied: boolean;
  /** A list of course IDs from the student's history and plan that satisfy this requirement. */
  satisfyingCourses: string[];
}
//#endregion
