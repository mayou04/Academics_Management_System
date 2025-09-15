import { Requisite } from "@/types/requisite.types";

//#region Enums
export enum ComparisonOps {
  gte = ">=",
  lte = "<=",
  eq = "=="
}

/** Defines the different types of users in the system. */
export enum UserRole {
  Student,
  Instructor,
  Registrar,
  AcademicAdvisor,
}

/** Represents the academic standing of a student based on earned credits. */
export enum Standing {
  Freshman = "U1",
  Sophomore = "U2",
  Junior = "U3",
  Senior = "U4",
}

/** Defines the different types of course sections, such as lectures or labs. */
export enum CourseSectionType {
  LEC = "LEC",
  REC = "REC",
  LAB = "LAB",
}

/** Specifies the mode of delivery for a course section. */
export enum InstructionMode {
  IN_PERSON = "in person",
  REMOTE = "remote",
  HYBRID = "hybrid",
}

/** Represents the current enrollment availability of a course section. */
export enum CourseStatus {
  WAITLIST = "waitlist",
  OPEN = "open",
  CLOSED = "closed",
}

/** Defines a student's status within a specific course for a given semester. */
export enum EnrollmentStatus {
  /** For a future course in a schedule */
  PLANNED = "Planned",

  /** For a current course in a schedule */
  ENROLLED = "Enrolled",

  WAITLISTED = "Waitlisted",

  DROPPED = "Dropped",

  WITHDREW = "Withdrew",

  /** For a past course in a schedule */
  COMPLETED = "Completed",
}

/** Represents the academic terms within a calendar year. */
export enum Term {
  FALL = "Fall",
  SPRING = "Spring",
  SUMMER_I = "Summer I",
  SUMMER_II = "Summer II",
  WINTER = "Winter",
}

/** Defines the days of the week. */
export enum DayOfWeek {
  SUNDAY,
  MONDAY,
  TUESDAY,
  WEDNESDAY,
  THURSDAY,
  FRIDAY,
  SATURDAY,
}
//#endregion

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

  /** A list of Stony Brook Curriculum requirements this course satisfies. */
  SBCs: SBC[];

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
}

/**
 * Represents a specific academic term (semester).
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
  /** The numeric value used for GPA calculations. @example 4.0 */
  gpaValue: number;

  /** A boolean indicating if this grade is considered passing. */
  isPassing: boolean;

  /** A boolean indicating if this grade should be included in GPA calculations. */
  includeInGpa: boolean;

  /** The symbol for the grade. @example "A", "C+", "S" */
  gradeSymbol: string;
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
 */
export interface Student extends User {
  /** The role discriminator for Students. */
  role: UserRole.Student;

  /** The student's complete academic record. */
  academicRecord: AcademicRecord;
}

/**
 * Represents a user with the Instructor role.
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
 */
export interface AcademicRecord {
  /** A list of all academic programs the student is enrolled in. */
  programs: Program[];

  /** A list of all past semesters the student has completed. */
  completedSemesters: StudentSemester[];

  /** The student's cumulative Grade Point Average. */
  cumulativeGpa: number;

  /** The total number of credits the student has earned. */
  cumulativeCredits: number;

  /** The semester the student is expected to graduate. */
  graduationTerm: Semester;

  /** A list of future semester schedules the student has planned. */
  plannedSchedules: StudentSemester[];

  /** The student's current academic standing (e.g., Freshman, Senior). */
  standing: Standing;

  /** A list of any active holds on the student's account. */
  accountHolds: AccountHold[];

  /** A log of important events and changes related to the student's record. */
  auditLog: LogEntry[];
}

/**
 * Represents a student's declared academic program (e.g., major, minor).
 */
export interface Program {
  /** The type of academic program. */
  type: "major" | "minor" | "specialization" | "honors";

  /** The unique identifier for the program. */
  id: number;

  /** The name of the program. @example "Computer Science" or "University Scholars" */
  name: string;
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
  courses: StudentSemesterEntry[];

  /** A reference to the semester this record applies to. */
  semester: Semester;

  /** A list of any special course permissions granted during this semester. */
  permissions: CoursePermission[];
}

/**
 * Represents a student's enrollment in a single course for a given semester.
 */
export interface StudentSemesterEntry {
  /** A reference to the specific course section. */
  courseSection: CourseSection;

  /** The student's enrollment status in the course. */
  status: EnrollmentStatus;

  /** The final grade for the course. Only present if status is 'COMPLETED'. */
  grade?: Grade;

  /** A student's rating of the course workload. Only present after completion. */
  workload?: number;

  /** Populated if the student's status is 'WAITLISTED'. */
  waitlistPosition?: number;

  /** Any special permissions or waivers for this enrollment. */
  waivers?: Waiver[];
}

/**
 * Represents an entry in a student's audit log.
 */
export interface LogEntry {
  /** The date and time the log entry was created. */
  timestamp: Date;

  /** The note or description of the logged event. */
  note: string;

  /** The ID of the student this log entry belongs to. */
  studentId: string;
}

/**
 * Represents a formal waiver for an academic requirement, granted by an
 * authorized user like an academic advisor or registrar.
 */
export interface Waiver {
  /** A human-readable description of the specific rule that was waived. */
  description: string;

  /** The ID of the user who granted the waiver. */
  grantedByUserId: string;

  /** The date and time the waiver was officially granted. */
  grantedAt: Date;

  /** An optional note or reason explaining the justification for the waiver. */
  note?: string;
}

/**
 * Represents a hold placed on a student's account, typically by a department or administrator.
 */
export interface AccountHold {
  /** A human-readable description of the hold. */
  description: string;

  /** The ID of the user who placed the hold. */
  placedByUserId: string;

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

  /** A reference to the semester this section is offered in. */
  semester: Semester;

  /** A reference to the courseId catalog entry for this section. */
  courseId: string;

  /** The section number. @example 1 */
  sectionNumber: number;

  /** The type of the section (e.g., Lecture, Lab). */
  type: CourseSectionType;

  /** A list of final grade entries for all students in the section. */
  gradeEntries: GradeEntry[];

  /** The start time for the class meeting. */
  timeStart: Date;

  /** The end time for the class meeting. */
  timeEnd: Date;

  /** The days of the week the class meets. */
  weekdays: DayOfWeek[];

  /** A reference to the physical location of the class. */
  location: Location;

  /** A list of other sections that are associated with this one (e.g., a lab for a lecture). */
  associatedSections: CourseSection[];

  /** The mode of instruction for the course. */
  instructionMode: InstructionMode;

  /** The current enrollment status of the course. */
  courseStatus: CourseStatus;

  /** A list of instructors teaching this section. */
  instructors: Instructor[];

  /** An ordered list of student IDs on the waitlist for this section. */
  waitlist: string[];
}

/**
 * Represents the final grade for a specific student in a course section.
 */
export interface GradeEntry {
  /** A reference to the student receiving the grade. */
  student: Student;

  /** A reference to the student's semester entry, which contains the grade object. */
  gradeObject: StudentSemesterEntry;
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