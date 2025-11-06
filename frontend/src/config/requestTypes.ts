import type { ProgramDeclarationRequest, IncompleteDeadlineRequest, CoursePermission } from "@app-types";

/**
 * Discriminated union of all request types
 */
export type RequestTypes =
  | (ProgramDeclarationRequest & { requestType: "programDeclaration" })
  | (IncompleteDeadlineRequest & { requestType: "incompleteDeadline" })
  | (CoursePermission & { requestType: "coursePermission" });

/**
 * Configuration for each request type
 * Provides display properties and rendering functions
 */
export interface RequestTypeConfig<T extends RequestTypes = RequestTypes> {
  /** Display name for this request type */
  label: string;

  /** Extract title for the request card */
  getTitle: (request: T) => string;

  /** Extract description for the request card */
  getDescription: (request: T) => string;

  /** Get student information from the request */
  getStudentInfo: (request: T) => { name?: string; email?: string; sbuId?: string } | null;

  /** Get additional details to display */
  getDetails: (request: T) => Array<{ label: string; value: string }>;

  /** Badge variant for request type */
  badgeVariant: "default" | "secondary" | "outline" | "destructive";
}

/**
 * Request type registry - maps request types to their configurations
 * This is the polymorphic pattern that avoids if statements
 */
export const requestTypeRegistry: Record<RequestTypes["requestType"], RequestTypeConfig> = {
  programDeclaration: {
    label: "Program Declaration",
    badgeVariant: "default",

    getTitle: (request) => {
      const req = request as ProgramDeclarationRequest & { requestType: "programDeclaration" };
      const program = typeof req.program === "object" ? req.program : null;
      return `${program?.type === "Major" ? "Major" : "Minor"} Declaration: ${program?.name || "Unknown"}`;
    },

    getDescription: (request) => {
      const req = request as ProgramDeclarationRequest & { requestType: "programDeclaration" };
      const program = typeof req.program === "object" ? req.program : null;
      return `Student requesting to declare ${program?.name || "a program"}`;
    },

    getStudentInfo: (request) => {
      const req = request as ProgramDeclarationRequest & { requestType: "programDeclaration" };
      const student = typeof req.student === "object" ? req.student : null;
      return student && student !== null && typeof student === "object" && "name" in student
        ? {
            name: (student as { name?: string }).name,
            email: (student as { email?: string }).email,
            sbuId: (student as { SBU_ID?: number }).SBU_ID?.toString(),
          }
        : null;
    },

    getDetails: (request) => {
      const req = request as ProgramDeclarationRequest & { requestType: "programDeclaration" };
      const program = typeof req.program === "object" ? req.program : null;

      const details: Array<{ label: string; value: string }> = [];

      if (program?.type) {
        details.push({ label: "Type", value: program.type });
      }
      if (program?.college) {
        details.push({ label: "College", value: program.college });
      }
      if (program?.programCode) {
        details.push({ label: "Program Code", value: program.programCode });
      }
      if (req.effectiveTerm) {
        details.push({ label: "Effective Term", value: req.effectiveTerm.toString() });
      }

      return details;
    },
  },

  coursePermission: {
    label: "Time Conflict Waiver",
    badgeVariant: "secondary",

    getTitle: (request) => {
      const req = request as CoursePermission & { requestType: "coursePermission" };
      const section = typeof req.section === "object" ? req.section : null;
      const course = section && typeof section.course === "object" ? section.course : null;

      return `Time Conflict Waiver: ${course?.subject || ""} ${course?.courseNumber || ""}`;
    },

    getDescription: (request) => {
      const req = request as CoursePermission & { requestType: "coursePermission" };
      const section = typeof req.section === "object" ? req.section : null;
      const conflictingSection = typeof req.conflictingSection === "object" ? req.conflictingSection : null;
      const course = section && typeof section.course === "object" ? section.course : null;
      const conflictingCourse =
        conflictingSection && typeof conflictingSection.course === "object" ? conflictingSection.course : null;

      return `Student requesting permission to enroll in ${course?.subject || ""} ${course?.courseNumber || ""} despite time conflict with ${conflictingCourse?.subject || ""} ${conflictingCourse?.courseNumber || ""}`;
    },

    getStudentInfo: (request) => {
      const req = request as CoursePermission & { requestType: "coursePermission" };
      const student = typeof req.student === "object" ? req.student : null;
      return student && student !== null && typeof student === "object" && "name" in student
        ? {
            name: (student as { name?: string }).name,
            email: (student as { email?: string }).email,
            sbuId: (student as { SBU_ID?: number }).SBU_ID?.toString(),
          }
        : null;
    },

    getDetails: (request) => {
      const req = request as CoursePermission & { requestType: "coursePermission" };
      const section = typeof req.section === "object" ? req.section : null;
      const conflictingSection = typeof req.conflictingSection === "object" ? req.conflictingSection : null;
      const course = section && typeof section.course === "object" ? section.course : null;
      const conflictingCourse =
        conflictingSection && typeof conflictingSection.course === "object" ? conflictingSection.course : null;

      const details: Array<{ label: string; value: string }> = [];

      if (course) {
        details.push({ label: "Course", value: `${course.subject} ${course.courseNumber} - ${course.name}` });
      }
      if (conflictingCourse) {
        details.push({
          label: "Conflicts With",
          value: `${conflictingCourse.subject} ${conflictingCourse.courseNumber} - ${conflictingCourse.name}`,
        });
      }

      return details;
    },
  },

  incompleteDeadline: {
    label: "Incomplete Grade Extension",
    badgeVariant: "outline",

    getTitle: (request) => {
      const req = request as IncompleteDeadlineRequest & { requestType: "incompleteDeadline" };
      const gradeEntry = typeof req.gradeEntry === "object" ? req.gradeEntry : null;
      const courseSection =
        gradeEntry &&
        typeof gradeEntry === "object" &&
        "courseSection" in gradeEntry &&
        typeof (gradeEntry as Record<string, unknown>).courseSection === "object"
          ? (gradeEntry as Record<string, unknown>).courseSection
          : null;
      const course =
        courseSection &&
        typeof courseSection === "object" &&
        "course" in courseSection &&
        typeof (courseSection as Record<string, unknown>).course === "object"
          ? (courseSection as Record<string, unknown>).course
          : null;
      const courseTyped =
        course && typeof course === "object" ? (course as { subject?: string; courseNumber?: string }) : null;

      return `Incomplete Extension: ${courseTyped?.subject || ""} ${courseTyped?.courseNumber || ""}`;
    },

    getDescription: (request) => {
      const req = request as IncompleteDeadlineRequest & { requestType: "incompleteDeadline" };
      return req.justification || "Student requesting extension for incomplete grade";
    },

    getStudentInfo: (request) => {
      const req = request as IncompleteDeadlineRequest & { requestType: "incompleteDeadline" };
      const gradeEntry = typeof req.gradeEntry === "object" ? req.gradeEntry : null;
      const student =
        gradeEntry &&
        typeof gradeEntry === "object" &&
        "student" in gradeEntry &&
        typeof (gradeEntry as Record<string, unknown>).student === "object"
          ? (gradeEntry as Record<string, unknown>).student
          : null;
      return student && typeof student === "object" && "name" in student
        ? {
            name: (student as { name?: string }).name,
            email: (student as { email?: string }).email,
            sbuId: (student as { SBU_ID?: number }).SBU_ID?.toString(),
          }
        : null;
    },

    getDetails: (request) => {
      const req = request as IncompleteDeadlineRequest & { requestType: "incompleteDeadline" };
      const gradeEntry = typeof req.gradeEntry === "object" ? req.gradeEntry : null;
      const courseSection =
        gradeEntry &&
        typeof gradeEntry === "object" &&
        "courseSection" in gradeEntry &&
        typeof (gradeEntry as Record<string, unknown>).courseSection === "object"
          ? (gradeEntry as Record<string, unknown>).courseSection
          : null;
      const course =
        courseSection &&
        typeof courseSection === "object" &&
        "course" in courseSection &&
        typeof (courseSection as Record<string, unknown>).course === "object"
          ? (courseSection as Record<string, unknown>).course
          : null;
      const instructor = typeof req.instructor === "object" ? req.instructor : null;

      const details: Array<{ label: string; value: string }> = [];

      if (course && typeof course === "object") {
        const courseTyped = course as { subject?: string; courseNumber?: string; name?: string };
        details.push({
          label: "Course",
          value: `${courseTyped.subject || ""} ${courseTyped.courseNumber || ""} - ${courseTyped.name || ""}`,
        });
      }
      if (instructor && typeof instructor === "object") {
        const instructorTyped = instructor as { name?: string };
        details.push({ label: "Instructor", value: instructorTyped.name || "" });
      }
      if (req.newDeadline) {
        details.push({ label: "New Deadline", value: new Date(req.newDeadline).toLocaleDateString() });
      }

      return details;
    },
  },
};
