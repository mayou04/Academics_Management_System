export type ValidationResult = {
  isValid: boolean;
  errors: string[];
  warnings: string[];
  successfulCourses: string[];
};

/** Types of waivers that can be granted */
export enum WaiverType {
  PREREQUISITE = "PREREQUISITE",
  COREQUISITE = "COREQUISITE",
  DEGREEREQUIREMENT = "DEGREEREQUIREMENT",
  TIMECONFLICT = "TIMECONFLICT",
  ADMISSION = "ADMISSION",
}
