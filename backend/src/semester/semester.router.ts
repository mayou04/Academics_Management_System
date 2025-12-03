import { authenticate, requireRole } from "@/auth/auth.middleware";
import { SemesterModel } from "@/db/models";
import { parseSemesterId } from "@/utils/semester.utils";
import { EnrollmentFormSchema, Registrar } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { UserRole } from "@shared/user";
import { Router, type Request, type Response } from "express";
import { getSemesterById, setEnrollmentDate } from "./semester.repository";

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

router.get("/:semesterId", async (req: Request, res: Response) => {
  try {
    const semesterId = parseInt(req.params.semesterId, 10);
    const semester = await getSemesterById(semesterId);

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

router.put("/:semesterId/enrollment-dates", authenticate, requireRole(UserRole.Registrar), async (req, res) => {
  try {
    const registrar = req.user as Registrar;
    const { semesterId } = req.params;
    const parsedBody = EnrollmentFormSchema.parse(req.body);

    const targetId = parseInt(semesterId, 10);

    // Call the service function to set the enrollment date
    await setEnrollmentDate(targetId, parsedBody);

    const apiResponse = ApiResponse.success("Enrollment date set successfully", null);
    res.status(apiResponse.statusCode).json(apiResponse);
  } catch (error) {
    const apiResponse = ApiResponse.fail(error instanceof Error ? error.message : "Failed to set enrollment date", 500);
    res.status(apiResponse.statusCode).json(apiResponse);
  }
});

export default router;
