/** Defines a student's status within a specific course for a given semester */
export enum EnrollmentStatus {
  PLANNED = "Planned",
  ENROLLED = "Enrolled",
  WAITLISTED = "Waitlisted",
  DROPPED = "Dropped",
  WITHDREW = "Withdrew",
  COMPLETED = "Completed",
  // Approval pipeline states
  PENDING_PREREQS = "Pending Prerequisites",
  PENDING_TIME_CONFLICT = "Pending Time Conflict",
  PENDING_DEPT_PERMISSION = "Pending Department Permission",
  REJECTED = "Rejected",
}

/** Defines the different types of course sections (class), such as lectures or labs */
export enum CourseSectionType {
  LEC = "LEC",
  REC = "REC",
  LAB = "LAB",
  TUT = "TUT",
  SEM = "SEM",
}

/** Specifies the mode of delivery for a course section */
export enum InstructionMode {
  IN_PERSON = "in person",
  REMOTE = "remote",
  HYBRID = "hybrid",
}

/** Represents the current enrollment availability of a course section */
export enum CourseStatus {
  WAITLIST = "waitlist",
  OPEN = "open",
  CLOSED = "closed",
}

/** Defines the days of the week */
export enum DayOfWeek {
  SUNDAY = "SUNDAY",
  MONDAY = "MONDAY",
  TUESDAY = "TUESDAY",
  WEDNESDAY = "WEDNESDAY",
  THURSDAY = "THURSDAY",
  FRIDAY = "FRIDAY",
  SATURDAY = "SATURDAY",
  FLEX = "FLEX",
  APPT = "APPT",
}
