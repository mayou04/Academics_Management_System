// --- DB Setup & Import Logic ---
// This file defines all Mongoose models, import helpers, and orchestrates database initialization and data seeding.
// Key functions:
//   - initMongoose(): Connects to MongoDB and ensures collections exist.
//   - setupDB(): Drops collections (if needed), imports data from YAML/JSON, and links academic records to programs.
//   - importYamlBatch(): Helper to batch-import YAML files for each domain.
//   - dropDBCollections(): Drops all collections for a clean slate.
// Models, import mappings, and import functions are defined below.
// See import.md for a high-level overview.

import mongoose, { type Model } from "mongoose";
import fs from "fs";
import path from "path";
import pino from "pino";
import env from "@/utils/env";
import { linkAcademicRecordPrograms, linkStudentEntriesToCourseSections } from "@/db/referenceLinker";
import { importScheduleFromPdfFile } from "@/schedule/schedule.service";
import { fileURLToPath } from "url";

import {
  // Academic
  AcademicRecordModel,
  UniversityRequirementModel,
  ProgramModel,
  ProgramDeclarationRequestModel,
  StudentSemesterEntryModel,
  StudentSemesterModel,
  AccountHoldModel,
  WaiverModel,
  LogEntryModel,
  IncompleteDeadlineRequestModel,
  // Course
  CourseModel,
  CourseSectionModel,
  GradeEntryModel,
  SBCModel,
  GradeModel,
  LocationModel,
  CourseGroupModel,
  CoursePermissionModel,
  // Other
  PlanModel,
  SemesterModel,
  UserModel,
  RequisiteModel,
} from "@/db/models";

import {
  importUsers,
  importRooms,
  importAcademicCalendar,
  importGraduationRequirements,
  importCourses,
} from "@/import/import.service";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const dataFolder = path.join(__dirname, "../../data/");

const logger = pino();

const { DB_HOST, DB_PORT, DB_NAME } = env;
const mongo_uri = `mongodb://${DB_HOST}:${DB_PORT}/${DB_NAME}`;

// --- All Mongoose models used for import and initialization ---
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const models: Array<Model<any>> = [
  // Academic
  AcademicRecordModel,
  UniversityRequirementModel,
  ProgramModel,
  ProgramDeclarationRequestModel,
  StudentSemesterEntryModel,
  StudentSemesterModel,
  AccountHoldModel,
  WaiverModel,
  LogEntryModel,
  IncompleteDeadlineRequestModel,
  // Course
  CourseModel,
  CourseSectionModel,
  GradeEntryModel,
  SBCModel,
  GradeModel,
  LocationModel,
  CourseGroupModel,
  CoursePermissionModel,
  // Other
  PlanModel,
  SemesterModel,
  UserModel, // we can ignore the discrimated user models
  RequisiteModel,
];

// Connect to MongoDB and ensure all collections exist
export const initMongoose = async () => {
  try {
    await mongoose.connect(mongo_uri);
    logger.info(`Connected to MongoDB at ${mongo_uri}`);
  } catch (err) {
    logger.fatal({ err }, `Failed to connect to MongoDB at ${mongo_uri}`);
    process.exit(1);
  }

  // ensures all collections are initialized
  await Promise.all(models.map((m) => m.createCollection()));
  logger.info("Ensured MongoDB collections");
};

const userYamlFiles = {
  default: "users/users1.yaml",
  student_full_1: "users/student_full_1.yaml",
  student_full_2: "users/student_full_2.yaml",
  registrars: "users/registrars.yaml",
} as const;

const roomYamlFiles = {
  room1: "rooms/rooms1.yaml",
  room2: "rooms/rooms2.yaml",
} as const;

const academicCalendarYamlFiles = {
  1258: "academic_calendars/academic_calendar_Fall2025.yaml",
  1265: "academic_calendars/academic_calendar_Spring2026.yaml",
} as const;

const degreeYamlFiles = {
  ams_degree: "degrees/ams-degree.yaml",
  bio_degree: "degrees/bio-degree.yaml",
  cse_degree: "degrees/cse-degree.yaml",
  eco_degree: "degrees/eco-degree.yaml",
  pol_degree: "degrees/pol-degree.yaml",
  psy_degree: "degrees/psy-degree.yaml",
  all: "degrees/sample-degree.yaml",
  // TODO: graduation_requirements is in a separate format. maybe abstract to a separate import function
  graduation_requirements: "degrees/graduation_requirements.yaml",
} as const;

// Explicitly list all YAML files in backend/data/courses/
const courseYamlFiles = {
  ams: "courses/ams-f25-courses.yaml",
  arh: "courses/arh-f25-courses.yaml",
  bio: "courses/bio-f25-courses.yaml",
  che: "courses/che-f25-courses.yaml",
  chi: "courses/chi-f25-courses.yaml",
  cse: "courses/cse-f25-courses.yaml",
  eco: "courses/eco-f25-courses.yaml",
  egl: "courses/egl-f25-courses.yaml",
  his: "courses/his-f25-courses.yaml",
  phi: "courses/phi-f25-courses.yaml",
  phy: "courses/phy-f25-courses.yaml",
  pol: "courses/pol-f25-courses.yaml",
  psy: "courses/psy-f25-courses.yaml",
  soc: "courses/soc-f25-courses.yaml",
  spn: "courses/spn-f25-courses.yaml",
  wrt: "courses/wrt-f25-courses.yaml",
} as const;

const courseSectionPdfFiles = {
  fall2025: "course_sections/Fall 2025 UGRD.pdf",
  spring2026: "course_sections/Spring 2026 UGRD.pdf",
} as const;

export type SetupDBOptions = {
  users?: Array<keyof typeof userYamlFiles>;
  rooms?: Array<keyof typeof roomYamlFiles>;
  academicCalendars?: Array<keyof typeof academicCalendarYamlFiles>;
  degrees?: Array<keyof typeof degreeYamlFiles>;
  courses?: Array<keyof typeof courseYamlFiles>;
  courseSections?: Array<{
    key: keyof typeof courseSectionPdfFiles;
    semesterId: number;
    subjects?: string[];
    replaceExisting?: boolean;
  }>;
};

// Helper: Import a batch of YAML files for a given domain
async function importYamlBatch<T extends Record<string, string>>(
  mapping: T,
  selected: Array<keyof T> | undefined,
  importFn: (yaml: string) => Promise<unknown>,
) {
  if (!selected) return;
  for (const key of selected) {
    const yamlPath = path.resolve(__dirname, dataFolder + mapping[key]);
    const yamlContent = fs.readFileSync(yamlPath, "utf8");
    await importFn(yamlContent);
  }
}

// Helper: Import course sections from PDF files
async function importCourseSectionBatch(
  mapping: typeof courseSectionPdfFiles,
  selected:
    | Array<{
        key: keyof typeof courseSectionPdfFiles;
        semesterId: number;
        subjects?: string[];
        replaceExisting?: boolean;
      }>
    | undefined,
) {
  if (!selected) return;

  for (const config of selected) {
    const pdfPath = path.resolve(__dirname, dataFolder + mapping[config.key]);
    logger.info(
      { pdfPath, semesterId: config.semesterId, subjects: config.subjects },
      "Importing course sections from PDF",
    );
    // const result = await importScheduleFromPdfFile({
    await importScheduleFromPdfFile({
      semesterId: config.semesterId,
      pdfPath,
      subjects: config.subjects,
      replaceExisting: config.replaceExisting ?? true,
    });
    // logger.info('
    //   {
    //     total: result.total,
    //     upserted: result.upserted,
    //     updated: result.updated,
    //     skipped: result.skipped,
    //     errors: result.errors.length,
    //     warnings: result.warnings.length,
    //   },
    //   "Course section import completed",
    // );'
  }
}

// Drop all MongoDB collections (for clean re-import)
export async function clearDatabase() {
  await Promise.all(
    models.map(async (m) => {
      try {
        await m.collection.drop();
      } catch (err) {
        if (typeof err === "object" && err !== null && "code" in err && (err as { code?: number }).code !== 26) {
          logger.error({ model: m.modelName, err }, "Error dropping collection");
        }
      }
    }),
  );
  logger.info("Dropped MongoDB collections");
}

// Main setup: Drop collections, import all data, and link academic records
export async function setupDatabase(options: SetupDBOptions, dropExisting: boolean = true) {
  if (dropExisting) await clearDatabase();

  // Import order: graduation requirements, academic calendar, rooms, courses, course sections, then users
  await importYamlBatch(degreeYamlFiles, options.degrees, importGraduationRequirements);
  await importYamlBatch(academicCalendarYamlFiles, options.academicCalendars, importAcademicCalendar);
  await importYamlBatch(roomYamlFiles, options.rooms, importRooms);

  // Courses should be scraped before sections
  await importYamlBatch(courseYamlFiles, options.courses, importCourses);
  await importCourseSectionBatch(courseSectionPdfFiles, options.courseSections);

  await importYamlBatch(userYamlFiles, options.users, importUsers);

  await linkStudentEntriesToCourseSections();
  await linkAcademicRecordPrograms();
}
