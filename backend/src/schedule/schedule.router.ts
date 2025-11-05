import express, { type Router, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { importScheduleFromPdf } from "@/scraper/schedule.import";
import { detectSemesterFromPdfHeader } from "@/scraper/parser-pdfjs";
import { SemesterModel } from "@/db/semester.schema";
import { Term } from "@app-types/enums";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

const scheduleRouter: Router = express.Router();

/**
 * Generate numeric semester ID based on term and year
 * Format: YYYYMM where MM represents the term
 * Fall: 09, Spring: 01, Summer I: 05, Summer II: 07, Winter: 12
 */
// TODO: Verify these numbers match the intended semester IDs we store in db
function generateSemesterId(term: Term, year: number): number {
  const termCodes: Record<Term, string> = {
    [Term.SPRING]: "01",
    [Term.SUMMER_I]: "05",
    [Term.SUMMER_II]: "07",
    [Term.FALL]: "09",
    [Term.WINTER]: "12",
  };

  const termCode = termCodes[term];
  if (!termCode) {
    throw new Error(`Invalid term: ${term}`);
  }

  return Number(`${year}${termCode}`);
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
// TODO: No Authentication/Authorization Check here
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

      if (!found) {
        // Generate semester ID and create dummy semester record with default JS date (Jan 1, 1970)
        const semesterId = generateSemesterId(detected.term as Term, detected.year);
        const defaultDate = new Date(0); // Default JS date: Jan 1, 1970 UTC

        const dummySemester = new SemesterModel({
          sem_id: semesterId, // Numeric semester ID (e.g., 202509)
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

      const semesterId: number = (found as unknown as { sem_id: number }).sem_id; // numeric ID like 202509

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
