// import { z } from "zod";
// import { OpenAPIRegistry } from "@asteasolutions/zod-to-openapi";
//
// export const importRegistry = new OpenAPIRegistry();
//
// // --- Request/Response Schemas ---
//
// export const ImportResponseSchema = z
//   .object({
//     success: z.boolean(),
//     message: z.string(),
//     imported: z.number(),
//     errors: z.array(z.string()).optional(),
//   })
//   .openapi("ImportResponse");
//
// try {
//   importRegistry.register("ImportResponse", ImportResponseSchema);
// } catch (e) {
//   console.warn("Skipping ImportResponse schema from OpenAPI", e);
// }
//
// // --- OpenAPI Registration ---
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/users",
//   summary: "Import users from YAML file",
//   description: "Parses and imports users (students, instructors, advisors, registrars) from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Users imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/academic-calendar",
//   summary: "Import academic calendar from YAML file",
//   description: "Parses and imports semester dates and academic calendar from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Academic calendar imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/graduation-requirements",
//   summary: "Import graduation requirements from YAML file",
//   description: "Parses and imports university-level graduation requirements from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Graduation requirements imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });
//
// importRegistry.registerPath({
//   method: "post",
//   path: "/api/import/rooms",
//   summary: "Import room capacities from YAML file",
//   description: "Parses and imports room locations and capacities from YAML file into MongoDB",
//   tags: ["Import"],
//   request: {
//     body: {
//       content: {
//         "text/plain": {
//           schema: {
//             type: "string",
//             description: "YAML content as text",
//           },
//         },
//       },
//     },
//   },
//   responses: {
//     200: {
//       description: "Rooms imported successfully",
//       content: {
//         "application/json": {
//           schema: ImportResponseSchema,
//         },
//       },
//     },
//   },
// });

import { ProgramType } from "@shared/enrollment";
import { GradeSymbol } from "@shared/grades";

// User.Student imports

export interface ImportClass {
  class_id: number; // section.classNumber
  department: string; // course.department
  course_num: number; // course.number
  section: string; // section.sectionNumber
  semester: string; // section.semesterId (SemesterTerm)
  year: number; // section.semesterId
  credits: number; // StudentSemesterEntry.attemptedCredits
  GPNC: string | null; // StudentSemesterEntry.GPNC (GradeSymbol)
  grade: string | null; // StudentSemesterEntry.gradeSymbol (GradeSymbol)
}

export interface ImportTransferClass {
  class: string; // other uni's courseCode
  university: string; // other uni's name
  credits: number;
  department: string; // sbu's course.department
  course_num: number; // sbu's course.number
  grade: string; // (GradeSymbol)
}

export interface ImportStudentSemesterEntry {
  _classNumber?: number; // transfered class has it undefined
  _department: string;
  _courseNumber: number;
  _sectionNumber?: string; // transfered class has it undefined
  _semester: number;
  class?: string;
  credits: number;
  GPNC?: GradeSymbol;
  grade: GradeSymbol | undefined;
  university?: string;
}

// Planned course entry for future semesters
export interface ImportPlannedClass {
  _department: string;
  _courseNumber: number;
  _semester: number;
  credits: number;
}

// Account hold entry abstraction
export interface ImportAccountHold {
  type: string;
  description: string;
  department?: string;
  note?: string;
  placedAt?: Date | string;
  placedByUser?: string;
}

// Waiver entry abstraction
export interface ImportWaiver {
  type: string;
  description?: string;
  reason?: string;
  grantedAt?: Date | string;
  grantedByUser?: string;
  note?: string;
  target?: { course1: string; course2: string };
}

// Raw Program Abstraction
export interface RawProgram {
  type: ProgramType;
  code: string;
  degree: string;
  requirementVersion: number; // semester ID
}
