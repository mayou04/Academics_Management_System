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