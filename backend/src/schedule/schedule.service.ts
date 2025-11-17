import { fileURLToPath } from "url";
import path from "path";
import fs from "fs";
import { importScheduleFromPdf } from "@/scraper/schedule.import";
import { linkStudentEntriesToCourseSections } from "@/db/referenceLinker";

import { CourseSectionModel } from "@/db/course.schema";
import { InstructionMode, CourseStatus } from "@app-types/enums";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// TEMP: Test function to force CourseSection collection creation
export async function testCourseSectionCreation() {
  try {
    // Find an existing course or create a dummy one
    const courseDoc = (await CourseSectionModel.db.model("Course").findOne({}).select("_id").lean()) as {
      _id?: unknown;
    } | null;
    let courseId: unknown;
    if (!courseDoc || typeof courseDoc._id === "undefined") {
      const created = await CourseSectionModel.db.model("Course").create({
        courseCode: "DUMMY100",
        department: "DUMMY",
        number: 100,
        credits: 3,
        requisite: {},
        sbcs: [],
        name: "Dummy Course",
        description: "Temporary dummy course for testing.",
        firstOfferedSemesterId: 1258,
        lastOfferedSemesterId: 1258,
      });
      courseId = created._id;
    } else {
      courseId = courseDoc._id;
    }

    const dummy = await CourseSectionModel.create({
      classNumber: 99999,
      semesterId: 1258,
      course: courseId,
      sectionNumber: "01",
      type: "LEC",
      gradeEntries: [],
      meetingTimes: [],
      associatedSections: [],
      instructionMode: InstructionMode.IN_PERSON,
      courseStatus: CourseStatus.OPEN,
      instructors: [],
      waitlist: [],
      waitlistCapacity: 0,
      capacity: 0,
    });
    console.log("Dummy CourseSection created:", dummy);
  } catch (err) {
    console.error("Failed to create dummy CourseSection:", err);
  }
}

/**
 * Test utility: Import Fall 2025 schedule from PDF for development/testing.
 * Call this after DB initialization to test import logic.
 */
export async function importFall2025ScheduleTest() {
  try {
    const semesterId = 1258;
    const pdfPath = path.resolve(__dirname, "../../data/course_sections/Fall 2025 UGRD.pdf");
    const result = await importScheduleFromPdfFile({
      semesterId,
      pdfPath,
      subjects: ["AMS"],
      replaceExisting: true,
    });
    console.log("[Test Import] Imported schedule:", {
      total: result.total,
      upserted: result.upserted,
      updated: result.updated,
      skipped: result.skipped,
      errors: result.errors,
      warnings: result.warnings,
    });
    return result;
  } catch (err) {
    console.error("[Test Import] Failed to import schedule:", err);
    throw err;
  }
}

/**
 * Service to import schedule from a PDF file for testing or automation.
 * @param semesterId Numeric semester ID (e.g., 1258 for Fall 2025)
 * @param pdfPath Absolute path to the PDF file
 * @param subjects Optional array of subject codes
 * @param replaceExisting Whether to replace existing sections
 */
export async function importScheduleFromPdfFile({
  semesterId,
  pdfPath,
  subjects,
  replaceExisting = true,
}: {
  semesterId: number;
  pdfPath: string;
  subjects?: string[];
  replaceExisting?: boolean;
}) {
  const pdfBuffer = fs.readFileSync(pdfPath);
  const result = await importScheduleFromPdf({
    semesterId,
    pdfBuffer,
    subjects,
    replaceExisting,
  });
  // Link student semester entries to course sections after importing new sections
  await linkStudentEntriesToCourseSections();
  return result;
}
