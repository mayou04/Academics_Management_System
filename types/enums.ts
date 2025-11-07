/** Comparison operators for attribute requirements */
export enum ComparisonOps {
  gte = ">=",
  lte = "<=",
  eq = "==",
  in_college = "IN_COLLEGE",
}

/** Defines the different types of users in the system */
export enum UserRole {
  Student = "Student",
  Instructor = "Instructor",
  Registrar = "Registrar",
  AcademicAdvisor = "AcademicAdvisor",
}

/**
 * @deprecated Use the one in shared types
 * Types of academic programs
 * */
export enum ProgramType {
  Major = "Major",
  Minor = "Minor",
  AOI = "AOI",
  Specialization = "Specialization", // TODO: we do not need to support specializations
  Honors = "Honors", // TODO: don't need honors
}

/** The school that major is in */
export enum CollegeType {
  CAS = "CAS",
  CEAS = "CEAS",
}

/** Represents the academic standing of a student based on earned credits */
export enum Standing {
  Freshman = "U1",
  Sophomore = "U2",
  Junior = "U3",
  Senior = "U4",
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

/**
 * @deprecated Use the enum in shared/enrollment
 * Defines a student's status within a specific course for a given semester
 * */
export enum EnrollmentStatus {
  PLANNED = "Planned",
  ENROLLED = "Enrolled",
  WAITLISTED = "Waitlisted",
  DROPPED = "Dropped",
  WITHDREW = "Withdrew",
  COMPLETED = "Completed",
}

/** Represents the academic terms within a calendar year */
export enum Term {
  FALL = "Fall",
  SPRING = "Spring",
  SUMMER_I = "Summer I",
  SUMMER_II = "Summer II",
  WINTER = "Winter",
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

/** Types of holds that can be placed on a student account */
export enum HoldType {
  ADVISING = "Academic Advising Hold",
  FINANCIAL = "Financial Hold",
}

/** Actions that can be logged in a student's audit trail */
export enum LogAction {
  DECLARE_PROGRAM = "Declare Program",
  REMOVE_PROGRAM = "Remove Program",
  PROGRAM_REQ_VERSION_CHANGE = "Program Requirement Version Change",
  WAIVE_DEGREE_REQ = "Waive Degree Requirement",
  UNWAIVE_DEGREE_REQ = "Unwaive Degree Requirement",
  WAIVE_PREREQ = "Waive Prerequisite",
  UNWAIVE_PREREQ = "Unwaive Prerequisite",
  WAIVE_TIMECONFLICT = "Waive Time Conflict",
  UNWAIVE_TIMECONFLICT = "Unwaive Time Conflict",
  WAIVE_ADMISSION_REQ = "Waive Admission Requirement",
  UNWAIVE_ADMISSION_REQ = "Unwaive Admission Requirement",
  ADD_CLASS = "Add Class",
  DROP_CLASS = "Drop Class",
  WAITLIST_ADD = "Waitlist Add",
  WAITLIST_REMOVE = "Waitlist Remove",
  GRADE_SUBMIT = "Grade Submission",
  INCOMPLETE_DEADLINE_CHANGE = "Incomplete Deadline Change",
  PLACE_HOLD = "Place Hold",
  REMOVE_HOLD = "Remove Hold",
}

/** Types of waivers that can be granted */
export enum WaiverType {
  PREREQUISITE = "PREREQUISITE",
  COREQUISITE = "COREQUISITE",
  DEGREEREQUIREMENT = "DEGREEREQUIREMENT",
  TIMECONFLICT = "TIMECONFLICT",
  ADMISSION = "ADMISSION",
}

export enum AdvisorLevel {
  Department = "department",
  College = "college",
  University = "university",
}

export enum RequestStatus {
  Pending = "Pending",
  Approved = "Approved",
  Denied = "Denied",
  Cancelled = "Cancelled",
}
