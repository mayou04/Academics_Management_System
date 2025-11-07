/** Defines a student's status within a specific course for a given semester */
export enum EnrollmentStatus {
  PLANNED = "Planned",
  ENROLLED = "Enrolled",
  WAITLISTED = "Waitlisted",
  DROPPED = "Dropped",
  WITHDREW = "Withdrew",
  COMPLETED = "Completed",
}

/** Types of academic programs */
export enum ProgramType {
  Major = "Major",
  Minor = "Minor",
  AOI = "AOI",
  Specialization = "Specialization", // TODO: we do not need to support specializations
  Honors = "Honors", // TODO: don't need honors
}
