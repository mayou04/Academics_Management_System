import { Router, type Request, type Response } from "express";
import { SemesterModel } from "@/db/models";
import { ApiResponse } from "@shared/apiResponse";
import { parseSemesterId } from "@/utils/semester.utils";

const router = Router();

/**
 * GET /semesters
 * Returns all semesters sorted by semesterId descending (most recent first)
 * Parses semesterId into readable term and year
 */
router.get("/", async (_req: Request, res: Response) => {
  try {
    const semesters = await SemesterModel.find().select("semesterId").sort({ semesterId: -1 }).lean();

    // Parse semesterId into term and year for each semester
    const parsedSemesters = semesters.map((sem) => {
      const { year, term } = parseSemesterId(sem.semesterId);
      return {
        semesterId: sem.semesterId,
        term,
        year,
      };
    });

    const apiResponse = ApiResponse.success("Semesters retrieved successfully", parsedSemesters);
    res.status(apiResponse.statusCode).json(apiResponse);
  } catch (error) {
    const apiResponse = ApiResponse.fail(error instanceof Error ? error.message : "Failed to fetch semesters", 500);
    res.status(apiResponse.statusCode).json(apiResponse);
  }
});

/**
 * GET /semesters/:semesterId
 * Returns detailed semester information including all dates
 */
router.get("/:semesterId", async (req: Request, res: Response) => {
  try {
    const semesterId = parseInt(req.params.semesterId, 10);

    if (isNaN(semesterId)) {
      const apiResponse = ApiResponse.fail("Invalid semester ID", 400);
      return res.status(apiResponse.statusCode).json(apiResponse);
    }

    const semester = await SemesterModel.findOne({ semesterId }).lean();

    if (!semester) {
      const apiResponse = ApiResponse.fail("Semester not found", 404);
      return res.status(apiResponse.statusCode).json(apiResponse);
    }

    const apiResponse = ApiResponse.success("Semester retrieved successfully", semester);
    res.status(apiResponse.statusCode).json(apiResponse);
  } catch (error) {
    const apiResponse = ApiResponse.fail(error instanceof Error ? error.message : "Failed to fetch semester", 500);
    res.status(apiResponse.statusCode).json(apiResponse);
  }
});

export default router;
