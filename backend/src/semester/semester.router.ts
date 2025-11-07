import { Router, type Request, type Response } from "express";
import { SemesterModel } from "@/db/semester.schema";
import { ApiResponse } from "@app-types";

const router = Router();

/**
 * GET /semesters
 * Returns all semesters sorted by semesterId descending (most recent first)
 */
router.get("/", async (_req: Request, res: Response) => {
  try {
    const semesters = await SemesterModel.find().select("semesterId term year").sort({ semesterId: -1 }).lean();

    const apiResponse = ApiResponse.success("Semesters retrieved successfully", semesters);
    res.status(apiResponse.statusCode).json(apiResponse);
  } catch (error) {
    const apiResponse = ApiResponse.fail(error instanceof Error ? error.message : "Failed to fetch semesters", 500);
    res.status(apiResponse.statusCode).json(apiResponse);
  }
});

export default router;
