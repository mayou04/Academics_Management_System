import express, { type Router, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { importScheduleFromPdf } from "@/scraper/schedule.import";
import { detectSemesterFromPdfHeader } from "@/scraper/parser-pdfjs";
import { SemesterModel } from "@/db/semester.schema";
import { Term } from "@app-types/enums";
import dateService from "@/date/date.service";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

const scheduleRouter: Router = express.Router();

/**
 * Generate numeric semester ID based on term and year
 * Format: 1XXY where XX is last 2 digits of year, Y is term code
 * Winter: 1, Spring: 5, Summer I: 6, Summer II: 7, Fall: 8
 * Example: Fall 2025 = 1258 (1 + 25 + 8)
 */
function generateSemesterId(term: Term, year: number): number {
  const termCodes: Record<Term, number> = {
    [Term.WINTER]: 1,
    [Term.SPRING]: 5,
    [Term.SUMMER_I]: 6,
    [Term.SUMMER_II]: 7,
    [Term.FALL]: 8,
  };

  const termCode = termCodes[term];
  if (termCode === undefined) {
    throw new Error(`Invalid term: ${term}`);
  }

  // Get last 2 digits of year
  const yearLastTwo = year % 100;

  // Format: 1XXY (1 prefix + last 2 digits of year + term code)
  return 1000 + yearLastTwo * 10 + termCode;
}

/**
 * Get the previous semester given a term and year
 * registration time specified for Spring and Fall terms only.
 * TP: Claude Sonnet 4.5
 */
function getPreviousSemester(term: Term, year: number): { term: Term; year: number } {
  switch (term) {
    case Term.WINTER:
      return { term: Term.FALL, year: year - 1 };
    case Term.SPRING:
      return { term: Term.FALL, year: year - 1 };
    case Term.SUMMER_I:
      return { term: Term.SPRING, year: year };
    case Term.SUMMER_II:
      return { term: Term.SPRING, year: year };
    case Term.FALL:
      return { term: Term.SPRING, year: year };
    default:
      throw new Error(`Invalid term: ${term}`);
  }
}

const importSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    subjects: z.string().optional(),
  }),
  params: z.object({}),
});

// POST /api/schedule/import?subjects=CSE,MAT,AMS
// Semester is auto-detected from the PDF header (e.g., "Schedule of Classes for Fall 2025 ...")
// TODO: Add Authentication/Authorization Check
scheduleRouter.post(
  "/import",
  (req, res, next) => validateRequest(importSchema)(req, res, next),
  upload.single("file"),
  async (req: Request, res: Response) => {
    try {
      const subjects = req.query.subjects as string | undefined;

      console.log("Upload request received:", {
        subjects,
        hasFile: !!req.file,
        fileSize: req.file?.size,
        filename: req.file?.originalname,
        mimetype: req.file?.mimetype,
      });

      if (!req.file) {
        return res
          .status(400)
          .json({ success: false, message: "Missing PDF file under field 'file'", data: null, statusCode: 400 });
      }

      // Create copies of the buffer BEFORE any PDF.js operations to avoid ArrayBuffer detachment
      // PDF.js consumes/detaches ArrayBuffers, so we need separate copies for detection and parsing
      const bufferForDetection = Buffer.from(req.file.buffer);
      const bufferForImport = Buffer.from(req.file.buffer);

      // Detect semester from PDF header
      let detected;
      try {
        detected = await detectSemesterFromPdfHeader(bufferForDetection);
      } catch (e) {
        const message =
          e instanceof Error
            ? e.message
            : "Unable to detect semester from PDF header. Please ensure the PDF is a Course Offerings document.";
        return res.status(400).json({ success: false, message, data: null, statusCode: 400 });
      }

      // Check if semester exists in DB, create dummy record if not
      let found = await SemesterModel.findOne({ term: detected.term, year: detected.year }).lean();
      let warningMessage: string | undefined;

      // CRITICAL: Check if registration has already opened for this term
      // Per requirements 3.2: "SAM can prohibit changes to the class schedules for a term after class registration for that term has opened"
      // NOTE: advancedRegistrationBegins in a semester record indicates when registration for the NEXT semester opens
      // So to check if registration for THIS semester has opened, we need to look at the PREVIOUS semester's advancedRegistrationBegins

      // Find the previous semester to check when registration for THIS semester opened
      const prev = getPreviousSemester(detected.term as Term, detected.year);
      const previousSemester = await SemesterModel.findOne({
        term: prev.term,
        year: prev.year,
      }).lean();

      if (previousSemester) {
        const currentDate = dateService.now();
        const registrationDate = new Date(previousSemester.advancedRegistrationBegins);

        // Check if the registration date is valid (not the default Jan 1, 1970)
        const isValidDate = registrationDate.getTime() > new Date("1971-01-01").getTime();

        if (isValidDate && currentDate >= registrationDate) {
          const formattedRegDate = registrationDate.toLocaleDateString("en-US", {
            year: "numeric",
            month: "long",
            day: "numeric",
          });
          const message = `Class schedule import not allowed: Registration for ${detected.label} has already opened on ${formattedRegDate}. Class schedules cannot be modified after registration begins.`;
          return res.status(403).json({
            success: false,
            message,
            data: null,
            statusCode: 403,
          });
        }
      }

      if (!found) {
        // Generate semester ID and create dummy semester record with default JS date (Jan 1, 1970)
        const semesterId = generateSemesterId(detected.term as Term, detected.year);
        const defaultDate = new Date(0); // Default JS date: Jan 1, 1970 UTC

        const dummySemester = new SemesterModel({
          semesterId: semesterId, // Numeric semester ID (format: 1XXY, e.g., 1258 for Fall 2025)
          term: detected.term,
          year: detected.year,
          majorMinorChangeStart: defaultDate,
          majorMinorChangeEnd: defaultDate,
          semesterStart: defaultDate,
          semesterEnd: defaultDate,
          courseWithdrawalEnd: defaultDate,
          waitlistProcessEnd: defaultDate,
          waitlistDate: defaultDate,
          GPNCSelectionEnd: defaultDate,
          lateRegistration: defaultDate,
          advancedRegistrationBegins: defaultDate,
        });
        found = await dummySemester.save();
        warningMessage = `Created dummy semester record for ${detected.label} (ID: ${semesterId}) with default dates (Jan 1, 1970). Please update with correct semester dates later.`;
        console.log(warningMessage);
      }

      const semesterId: number = (found as unknown as { semesterId: number }).semesterId; // numeric ID like 1258

      const importResult = await importScheduleFromPdf({
        semesterId,
        pdfBuffer: bufferForImport,
        subjects: subjects?.split(",").map((s) => s.trim()),
        replaceExisting: true, // Always replace existing sections (scoped by subjects filter if provided)
      });

      // If parser reported errors and nothing was imported/updated, treat as failure
      if (importResult.upserted + importResult.updated === 0 && importResult.errors.length > 0) {
        const message = `PDF parsing failed: ${importResult.errors[0]}`;
        return res.status(500).json({ success: false, message, data: importResult, statusCode: 500 });
      }

      // Add semester warning to import warnings if dummy semester was created
      if (warningMessage) {
        importResult.warnings.unshift(warningMessage);
      }

      const message =
        `Imported ${importResult.total} sections for ${detected.label}: ` +
        `${importResult.upserted} upserted, ${importResult.updated} updated, ` +
        `${importResult.skipped} skipped${importResult.errors.length ? " with errors" : ""}`;

      return res.status(200).json({
        success: true,
        message,
        data: importResult,
        statusCode: 200,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to import schedule";
      res.status(500).json({ success: false, message, data: null, statusCode: 500 });
    }
  },
);

export default scheduleRouter;
