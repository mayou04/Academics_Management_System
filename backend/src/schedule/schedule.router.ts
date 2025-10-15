import express, { type Router, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { importScheduleFromPdf } from "@/scraper/schedule.import";
import { detectSemesterFromPdfHeader } from "@/scraper/parser-pdfjs";
import { Semester } from "@/db/semester.schema";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export const scheduleRouter: Router = express.Router();

const importSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    subjects: z.string().optional(),
  }),
  params: z.object({}),
});

// POST /api/schedule/import?subjects=CSE,MAT,AMS
// Semester is auto-detected from the PDF header (e.g., "Schedule of Classes for Fall 2025 ...")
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

      // Validate that semester exists in DB
      const found = await Semester.findOne({ term: detected.term, year: detected.year }).lean();
      if (!found) {
        const message = `No matching semester found in database for ${detected.label}. Please create it before importing.`;
        return res.status(400).json({ success: false, message, data: { warnings: [message] }, statusCode: 400 });
      }

      const semesterId: number = (found as unknown as { _id: number })._id; // numeric ID like 202509

      const importResult = await importScheduleFromPdf({
        semesterId,
        pdfBuffer: bufferForImport,
        subjects: subjects?.split(",").map((s) => s.trim()),
        // [ ] TODO: Consider making this configurable via query parameter to prevent accidental data loss
        replaceExisting: true, // Delete existing sections before import
      });

      // If parser reported errors and nothing was imported/updated, treat as failure
      if (importResult.upserted + importResult.updated === 0 && importResult.errors.length > 0) {
        const message = `PDF parsing failed: ${importResult.errors[0]}`;
        return res.status(500).json({ success: false, message, data: importResult, statusCode: 500 });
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
