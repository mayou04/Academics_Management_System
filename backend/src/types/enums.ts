//#region Enums
export enum ComparisonOps {
  gte = ">=",
  lte = "<=",
  eq = "==",
}

/**
 * Defines the different types of users in the system.
 * @deprecated Import from `@/users/user.types.ts` instead
 * */
export enum UserRole {
  Student,
  Instructor,
  Registrar,
  AcademicAdvisor,
}

export enum ProgramType {
  Major = "Major",
  Minor = "Minor",
  Specialization = "Specialization",
  Honors = "Honors",
}

/** Represents the academic standing of a student based on earned credits. */
export enum Standing {
  Freshman = "U1",
  Sophomore = "U2",
  Junior = "U3",
  Senior = "U4",
}

/** Defines the different types of course sections (class), such as lectures or labs. */
export enum CourseSectionType {
  LEC = "LEC",
  REC = "REC",
  LAB = "LAB",
  TUT = "TUT",
  SEM = "SEM",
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
  FLEX,
  APPT,
}

export enum HoldType {
  ADVISING = "Academic Advising Hold",
  FINANCIAL = "Financial Hold",
}

export enum LogAction {
  // Major/Minor Actions
  DECLARE_PROGRAM = "Declare Program",
  REMOVE_PROGRAM = "Remove Program",
  PROGRAM_REQ_VERSION_CHANGE = "Program Requirement Version Change",

  // Waiver Actions
  WAIVE_DEGREE_REQ = "Waive Degree Requirement",
  UNWAIVE_DEGREE_REQ = "Unwaive Degree Requirement",
  WAIVE_PREREQ = "Waive Prerequisite",
  UNWAIVE_PREREQ = "Unwaive Prerequisite",
  WAIVE_TIMECONFLICT = "Waive Time Conflict",
  UNWAIVE_TIMECONFLICT = "Unwaive Time Conflict",
  WAIVE_ADMISSION_REQ = "Waive Admission Requirement",
  UNWAIVE_ADMISSION_REQ = "Unwaive Admission Requirement",

  // Registration/Scheduling Actions
  ADD_CLASS = "Add Class",
  DROP_CLASS = "Drop Class",
  WAITLIST_ADD = "Waitlist Add",
  WAITLIST_REMOVE = "Waitlist Remove",

  // Grade Actions
  GRADE_SUBMIT = "Grade Submission",
  INCOMPLETE_DEADLINE_CHANGE = "Incomplete Deadline Change",

  // Hold Actions
  PLACE_HOLD = "Place Hold",
  REMOVE_HOLD = "Remove Hold",
}

export enum WaiverType {
  PREREQUISITE = "PREREQUISITE",
  COREQUISITE = "COREQUISITE",
  DEGREEREQUIREMENT = "DEGREEREQUIREMENT",
  TIMECONFLICT = "TIMECONFLICT",
  ADMISSION = "ADMISSION",
}
//#endregion
