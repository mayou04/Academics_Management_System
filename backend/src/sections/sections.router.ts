import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { CourseSectionModel } from "@/db/course.schema";
import { SemesterModel } from "@/db/semester.schema";

const router: Router = express.Router();

// NOTE: temporary - registrar header check is commented out so registrars can be tested without session wiring.
// TODO: Replace this header-based check with proper session-based auth (use session middleware to derive current user and verify role === UserRole.Registrar).
/*
// Simple header-based registrar check helper
async function ensureRegistrar(req: Request): Promise<{ ok: boolean; user?: unknown; message?: string }> {
  const sbu = req.header("x-user-sbu-id");
  if (!sbu) return { ok: false, message: "Missing X-User-SBU-ID header" };
  // Look up registrar by SBU_ID
  try {
    const user = await (await import("@/db/user.schema")).RegistrarModel.findOne({ SBU_ID: Number(sbu) }).lean();
    if (!user) return { ok: false, message: "User is not a registrar or not found" };
    if (user.role !== UserRole.Registrar) return { ok: false, message: "User is not registrar" };
    return { ok: true, user };
  } catch (err) {
    return { ok: false, message: "Error verifying registrar" };
  }
}
*/

const bodySchema = z.object({ capacity: z.number().int().min(0) });

// PATCH /api/sections/:id/capacity
router.patch("/:id/capacity", async (req: Request, res: Response) => {
  try {
    // Registrar check disabled temporarily; TODO: re-enable using session-based auth
    // const check = await ensureRegistrar(req);
    // if (!check.ok) return res.status(403).json({ success: false, message: check.message, data: null });

    const parsed = bodySchema.safeParse(req.body);
    if (!parsed.success)
      return res.status(400).json({ success: false, message: "Invalid body", data: parsed.error.errors });

    const sectionId = req.params.id;
    const section = await CourseSectionModel.findById(sectionId).lean();
    if (!section) return res.status(404).json({ success: false, message: "Section not found", data: null });

    // Load semester to check registration dates
    const semester = await SemesterModel.findOne({ sem_id: section.semester }).lean();
    if (!semester)
      return res.status(500).json({ success: false, message: "Semester record missing for section", data: null });

    const now = new Date();
    // Business rule: prohibit changes after advancedRegistrationBegins
    if (semester.advancedRegistrationBegins && now >= semester.advancedRegistrationBegins) {
      return res.status(403).json({
        success: false,
        message: "Cannot modify capacity after registration has opened for this semester",
        data: null,
      });
    }

    // Perform update
    const updated = await CourseSectionModel.findByIdAndUpdate(
      sectionId,
      { $set: { capacity: parsed.data.capacity } },
      { new: true },
    ).lean();

    return res.status(200).json({ success: true, message: "Capacity updated", data: updated });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ success: false, message, data: null });
  }
});

// GET /api/sections?semester=202509&page=1&limit=50
router.get("/", async (req: Request, res: Response) => {
  try {
    const semesterParam = req.query.semester as string | undefined;
    if (!semesterParam)
      return res.status(400).json({ success: false, message: "Missing semester query param", data: null });
    const semester = Number(semesterParam);
    if (Number.isNaN(semester))
      return res.status(400).json({ success: false, message: "Invalid semester", data: null });

    const pageParam = Number(req.query.page ?? 1);
    const limitParam = Number(req.query.limit ?? 50);
    const page = Number.isNaN(pageParam) || pageParam < 1 ? 1 : Math.floor(pageParam);
    const limit = Number.isNaN(limitParam) || limitParam < 1 ? 50 : Math.min(500, Math.floor(limitParam));

    // Build filter with optional query params
    const filter: Record<string, unknown> = { semester };
    const courseQ = typeof req.query.course === "string" ? req.query.course.trim() : undefined;
    const classNbrQ = typeof req.query.classNbr === "string" ? req.query.classNbr.trim() : undefined;
    const prefixQ = typeof req.query.prefix === "string" ? req.query.prefix.trim() : undefined;

    if (courseQ) {
      // case-insensitive partial match on course string
      filter.course = { $regex: courseQ, $options: "i" };
    }
    if (prefixQ) {
      // match prefix at start of course or anywhere (e.g., 'CSE')
      filter.course = filter.course || {};
      // if course already has a regex, compose by matching both: convert to $and
      if (filter.course.$regex) {
        // if both course and prefix provided, use $and
        filter.$and = [
          { course: { $regex: courseQ, $options: "i" } },
          { course: { $regex: `^${prefixQ}`, $options: "i" } },
        ];
        delete filter.course;
      } else {
        filter.course = { $regex: `^${prefixQ}`, $options: "i" };
      }
    }
    if (classNbrQ && !Number.isNaN(Number(classNbrQ))) {
      filter.classNbr = Number(classNbrQ);
    }

    const total = await CourseSectionModel.countDocuments(filter);
    const sections = await CourseSectionModel.find(filter)
      .sort({ classNbr: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean();

    return res.status(200).json({ success: true, message: "OK", data: { sections, total } });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    return res.status(500).json({ success: false, message, data: null });
  }
});

export default router;
