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

const STANDING_CREDIT_THRESHOLDS: { [key in Standing]: [number, number] } = {
  [Standing.Freshman]: [0, 23],
  [Standing.Sophomore]: [24, 56],
  [Standing.Junior]: [57, 84],
  [Standing.Senior]: [85, Infinity],
};

export const calculateStanding = (earnedCredits: number): Standing => {
  if (
    earnedCredits >= STANDING_CREDIT_THRESHOLDS[Standing.Senior][0] &&
    earnedCredits <= STANDING_CREDIT_THRESHOLDS[Standing.Senior][1]
  ) {
    return Standing.Senior;
  }
  if (
    earnedCredits >= STANDING_CREDIT_THRESHOLDS[Standing.Junior][0] &&
    earnedCredits <= STANDING_CREDIT_THRESHOLDS[Standing.Junior][1]
  ) {
    return Standing.Junior;
  }
  if (
    earnedCredits >= STANDING_CREDIT_THRESHOLDS[Standing.Sophomore][0] &&
    earnedCredits <= STANDING_CREDIT_THRESHOLDS[Standing.Sophomore][1]
  ) {
    return Standing.Sophomore;
  }
  return Standing.Freshman;
};
