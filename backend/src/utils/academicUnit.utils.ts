import { CollegeType } from "@app-types/enums";

/**
 * Map of subjects to their college affiliations
 * Based on the 6 supported subjects: BIO, PSY, CSE, ECO, AMS, POL
 * CSE and AMS are CEAS, others are CAS
 */
const SUBJECT_TO_COLLEGE: Record<string, CollegeType> = {
  // TODO: this mapping might be wrong, need to verify
  // CEAS subjects
  CSE: CollegeType.CEAS,
  AMS: CollegeType.CEAS,
  BME: CollegeType.CEAS, // Biomedical Engineering
  BMI: CollegeType.CEAS, // Biomedical Informatics
  CIV: CollegeType.CEAS, // Civil Engineering
  ESE: CollegeType.CEAS, // Electrical and Computer Engineering
  CME: CollegeType.CEAS,
  MEC: CollegeType.CEAS, // Mechanical Engineering
  TSM: CollegeType.CEAS, // Technological Systems Management
  EST: CollegeType.CEAS, // Technology and Society
  ISE: CollegeType.CEAS, // Industrial and Systems Engineering
  ESM: CollegeType.CEAS,
  ESG: CollegeType.CEAS,
  ECE: CollegeType.CEAS, // Electrical and Computer Engineering

  // CAS subjects // TODO: not finished yet
  BIO: CollegeType.CAS,
  PSY: CollegeType.CAS,
  ECO: CollegeType.CAS,
  POL: CollegeType.CAS,
  MAT: CollegeType.CAS, // Mathematics
  PHY: CollegeType.CAS, // Physics
  CHE: CollegeType.CAS, // Chemistry
  ANT: CollegeType.CAS, // Anthropology
  SOC: CollegeType.CAS, // Sociology
  HIS: CollegeType.CAS, // History
  ENG: CollegeType.CAS, // English
  WRT: CollegeType.CAS, // Writing
  LIN: CollegeType.CAS, // Linguistics
  PHI: CollegeType.CAS, // Philosophy
  // Add more as needed
};

/**
 * Get the college affiliation for a given subject/department code
 * @param subject - The subject/department code (e.g., "CSE", "BIO")
 * @returns The college type (CEAS or CAS), or undefined if unknown
 */
export function getCollegeFromSubject(subject: string): CollegeType | undefined {
  return SUBJECT_TO_COLLEGE[subject.toUpperCase()];
}

/**
 * Filter course sections based on academic advisor scope
 * Returns only sections that the advisor has access to
 * @param sections - Array of course sections (must have course.department populated)
 * @param advisorLevel - The advisor's level: "university", "college", or "department"
 * @param advisorAcademicUnit - Array of academic units the advisor belongs to
 * @returns Filtered array of course sections
 */
export function filterCourseSectionsForAdvisor<T extends { course?: { department: string } }>(
  sections: T[],
  advisorLevel: string,
  advisorAcademicUnit: string[],
): T[] {
  // University-level advisors can see all sections
  if (advisorLevel === "university" && advisorAcademicUnit.includes("SBU")) {
    return sections;
  }

  // Filter sections based on advisor scope
  return sections.filter((section) => {
    const courseSubject = section.course?.department;
    if (!courseSubject) {
      return false; // Skip sections without department info
    }

    return hasAdvisorAccessToCourse(advisorLevel, advisorAcademicUnit, courseSubject);
  });
}

/**
 * Check if an academic advisor has access to a course based on their level and academic unit
 * @param advisorLevel - The advisor's level: "university", "college", or "department"
 * @param advisorAcademicUnit - Array of academic units the advisor belongs to (e.g., ["SBU"], ["CEAS"], ["CSE", "ISE"])
 * @param courseSubject - The subject/department of the course (e.g., "CSE")
 * @returns true if the advisor has access, false otherwise
 */
export function hasAdvisorAccessToCourse(
  advisorLevel: string,
  advisorAcademicUnit: string[],
  courseSubject: string,
): boolean {
  // University-level advisors have access to all courses
  if (advisorLevel === "university" && advisorAcademicUnit.includes("SBU")) {
    return true;
  }

  // Department-level advisors have access to courses in their subject(s)
  if (advisorLevel === "department") {
    return advisorAcademicUnit.some((unit) => unit.toUpperCase() === courseSubject.toUpperCase());
  }

  // College-level advisors have access to courses in their college
  if (advisorLevel === "college") {
    const courseCollege = getCollegeFromSubject(courseSubject);
    if (!courseCollege) {
      // If we can't determine the college, deny access to be safe
      return false;
    }

    // Check if advisor's academic unit includes this college
    return advisorAcademicUnit.some((unit) => unit.toUpperCase() === courseCollege);
  }

  // Unknown level or no match
  return false;
}
