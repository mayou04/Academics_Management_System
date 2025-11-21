/** Represents the academic standing of a student based on earned credits */
export enum Standing {
  Freshman = "U1",
  Sophomore = "U2",
  Junior = "U3",
  Senior = "U4",
}

/** The school that major is in */
export enum CollegeType {
  CAS = "CAS",
  CEAS = "CEAS",
}

/** Types of academic programs */
export enum ProgramType {
  Major = "Major",
  Minor = "Minor",
  AOI = "AOI",
  Specialization = "Specialization", // TODO: we do not need to support specializations
  Honors = "Honors", // TODO: don't need honors
}
