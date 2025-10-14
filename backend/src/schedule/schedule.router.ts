import express, { type Router, type Request, type Response } from "express";
import multer from "multer";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { importScheduleFromPdf } from "@/schedule/schedule.service";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 25 * 1024 * 1024 } });

export const scheduleRouter: Router = express.Router();

const importSchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    semester: z.coerce.number().int().min(200000),
    subjects: z.string().optional(),
  }),
  params: z.object({}),
});

// POST /api/schedule/import?semester=202509&subjects=CSE,MAT,AMS
scheduleRouter.post(
  "/import",
  (req, res, next) => validateRequest(importSchema)(req, res, next),
  upload.single("file"),
  async (req: Request, res: Response) => {
    const semester = Number(req.query.semester);
    const subjects = req.query.subjects as string | undefined;

    console.log("Upload request received:", {
      semester,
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
    try {
      const result = await importScheduleFromPdf(semester, req.file.buffer, subjects);
      res.status(result.statusCode).json(result);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to import schedule";
      res.status(500).json({ success: false, message, data: null, statusCode: 500 });
    }
  },
);
