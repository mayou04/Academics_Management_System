/**
 * Link StudentSemesterEntry.courseSection to CourseSection after import
 */
export async function linkStudentEntriesToCourseSections() {
  const { StudentSemesterEntryModel, StudentSemesterModel, CourseModel } = await import("@/db/models");
  const { CourseSectionModel } = await import("@/db/course.schema");

  // Get all semesters with their entries
  const semesters = await StudentSemesterModel.find({}).populate("courses");
  let linked = 0;
  let notFound = 0;

  for (const semester of semesters) {
    const semesterId = semester.semester;
    if (!semesterId) continue;

    for (const courseEntry of semester.courses) {
      // Skip if courseEntry is just an ObjectId string
      if (typeof courseEntry === "string" || !courseEntry) continue;

      // Type assertion since mongoose populate returns mixed types
      const entry = courseEntry as unknown as {
        _id: unknown;
        _department?: string;
        _courseNumber?: number;
        _sectionNumber?: string;
        courseSection?: unknown;
      };

      // Skip if already linked
      if (entry.courseSection) continue;

      const dept = entry._department;
      const num = entry._courseNumber;
      const sec = entry._sectionNumber;

      if (!dept || !num || !sec) continue;

      // First, find the Course by department and number
      const course = await CourseModel.findOne({
        department: dept,
        number: num,
      });

      if (!course) {
        notFound++;
        continue;
      }

      // Then find the CourseSection by course ObjectId, section, and semesterId
      const section = await CourseSectionModel.findOne({
        course: course._id,
        sectionNumber: sec,
        semesterId: semesterId,
      });

      if (section) {
        await StudentSemesterEntryModel.updateOne({ _id: entry._id }, { $set: { courseSection: section._id } });
        linked++;
      } else {
        notFound++;
      }
    }
  }
  logger.info({ linked, notFound }, "Linked student entries to course sections");
}
import mongoose, { type Model } from "mongoose";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import pino from "pino";
import env from "@/utils/env";
import { linkAcademicRecordPrograms } from "@/db/referenceLinker";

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
const dataFolder = "../../data/";

const logger = pino();

const { DB_HOST, DB_PORT, DB_NAME } = env;
const mongo_uri = `mongodb://${DB_HOST}:${DB_PORT}/${DB_NAME}`;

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
} as const;

const roomYamlFiles = {
  default: "rooms/rooms1.yaml",
} as const;

const academicCalendarYamlFiles = {
  default: "academic_calendars/academic_calendar_Fall2025.yaml",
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

const courseYamlFiles = {
  ams: "courses/ams-f25-courses.yaml",
  bio: "courses/bio-f25-courses.yaml",
  cse: "courses/cse-f25-courses.yaml",
  eco: "courses/eco-f25-courses.yaml",
  pol: "courses/pol-f25-courses.yaml",
  psy: "courses/psy-f25-courses.yaml",
} as const;

const courseSectionPdfFiles = {
  fall2025: "course_sections/Fall 2025 UGRD.pdf",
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
  const { importScheduleFromPdfFile } = await import("@/schedule/schedule.service");

  for (const config of selected) {
    const pdfPath = path.resolve(__dirname, dataFolder + mapping[config.key]);
    logger.info(
      { pdfPath, semesterId: config.semesterId, subjects: config.subjects },
      "Importing course sections from PDF",
    );
    const result = await importScheduleFromPdfFile({
      semesterId: config.semesterId,
      pdfPath,
      subjects: config.subjects,
      replaceExisting: config.replaceExisting ?? true,
    });
    logger.info(
      {
        total: result.total,
        upserted: result.upserted,
        updated: result.updated,
        skipped: result.skipped,
        errors: result.errors.length,
        warnings: result.warnings.length,
      },
      "Course section import completed",
    );
  }
}

export async function dropDBCollections() {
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

export async function setupDB(options: SetupDBOptions, dropExisting: boolean = true) {
  if (dropExisting) await dropDBCollections();

  // Import order: graduation requirements, academic calendar, rooms, courses, course sections, then users
  await importYamlBatch(degreeYamlFiles, options.degrees, importGraduationRequirements);
  await importYamlBatch(academicCalendarYamlFiles, options.academicCalendars, importAcademicCalendar);
  await importYamlBatch(roomYamlFiles, options.rooms, importRooms);

  // Courses should be scraped before sections
  await importYamlBatch(courseYamlFiles, options.courses, importCourses);
  await importCourseSectionBatch(courseSectionPdfFiles, options.courseSections);

  await importYamlBatch(userYamlFiles, options.users, importUsers);

  // await linkStudentEntriesToCourseSections();
  await linkAcademicRecordPrograms();
}
