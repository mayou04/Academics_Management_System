import express, { type Router, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { importScheduleFromPdf } from "@/scraper/schedule.import";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export const scheduleRouter: Router = express.Router();

// Convert frontend semester format to backend numeric format
function convertSemesterToNumber(semester: string | number): number {
  if (typeof semester === "number") {
    return semester;
  }

  // Handle "fall-2025", "spring-2026", "summer-2025", "winter-2025" format
  const match = semester.match(/^(fall|spring|summer|winter)-(20\d{2})$/i);
  if (match) {
    const [, term, year] = match;
    const yearNum = parseInt(year);

    switch (term.toLowerCase()) {
      case "fall":
        return yearNum * 100 + 9; // 2025 -> 202509
      case "spring":
        return yearNum * 100 + 1; // 2026 -> 202601 (spring 2026)
      case "summer":
        return yearNum * 100 + 5; // 2025 -> 202505
      case "winter":
        return yearNum * 100 + 1; // 2025 -> 202501 (winter 2025, January)
      default:
        throw new Error(`Invalid semester term: ${term}`);
    }
  }

  // Try to parse as number
  const num = Number(semester);
  if (!isNaN(num) && num >= 200000) {
    return num;
  }

  throw new Error(
    `Invalid semester format: ${semester}. Use format like "fall-2025", "spring-2026", "summer-2025", "winter-2025" or "202509"`,
  );
}

const importSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    semester: z.union([z.string(), z.coerce.number()]),
    subjects: z.string().optional(),
  }),
  params: z.object({}),
});

// POST /api/schedule/import?semester=fall-2025&subjects=CSE,MAT,AMS
// Also supports: winter-2025, spring-2026, summer-2025, or numeric 202509
scheduleRouter.post(
  "/import",
  (req, res, next) => validateRequest(importSchema)(req, res, next),
  upload.single("file"),
  async (req: Request, res: Response) => {
    try {
      const semester = convertSemesterToNumber(req.query.semester as string | number);
      const subjects = req.query.subjects as string | undefined;

      console.log("Upload request received:", {
        originalSemester: req.query.semester,
        convertedSemester: semester,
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

      const importResult = await importScheduleFromPdf({
        semesterId: semester,
        pdfBuffer: req.file.buffer,
        subjects: subjects?.split(",").map((s) => s.trim()),
        replaceExisting: false, // Don't auto-delete existing data
      });

      // If parser reported errors and nothing was imported/updated, treat as failure
      if (importResult.upserted + importResult.updated === 0 && importResult.errors.length > 0) {
        const message = `PDF parsing failed: ${importResult.errors[0]}`;
        return res.status(500).json({ success: false, message, data: importResult, statusCode: 500 });
      }

      const message =
        `Imported ${importResult.total} sections: ` +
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
