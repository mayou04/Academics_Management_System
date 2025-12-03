import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { authenticate, requireRole } from "@/auth/auth.middleware";
import { UserRole } from "@shared/user";
import {
  enrollStudent,
  dropStudent,
  getStudentRegistrationSummary,
  getRegistrationWindow,
  selectGPNC,
} from "./registration.service";
import { StudentSemesterEntryModel, StudentSemesterModel, AcademicRecordModel } from "@/db/models";

const registrationRouter: Router = express.Router();

// Schema for enrollment request
const enrollSchema = z.object({
  body: z.object({
    classNumber: z.number(),
  }),
  query: z.object({}),
  params: z.object({}),
});

// Schema for drop request
const dropSchema = z.object({
  body: z.object({
    classNumber: z.number(),
  }),
  query: z.object({}),
  params: z.object({}),
});

// Schema for getting registration summary
const summarySchema = z.object({
  body: z.object({}).optional(),
  query: z.object({
    semesterId: z.string().transform((val) => parseInt(val, 10)),
  }),
  params: z.object({}),
});

/**
 * GET /api/registration/summary?semesterId=1258
 * Get student's registration summary for a semester
 */
registrationRouter.get(
  "/summary",
  authenticate,
  requireRole(UserRole.Student),
  (req, res, next) => validateRequest(summarySchema)(req, res, next),
  async (req: Request, res: Response) => {
    try {
      const studentId = req.user!._id;
      const { semesterId } = req.query as { semesterId: string };
      const semesterIdNum = parseInt(semesterId, 10);

      console.log(`[DEBUG] Getting registration summary for student ${studentId}, semester ${semesterIdNum}`);
      const summary = await getStudentRegistrationSummary(studentId, semesterIdNum);

      return res.status(200).json({
        success: true,
        type: "simple",
        message: "Registration summary retrieved successfully",
        data: summary,
      });
    } catch (error) {
      console.error("Error getting registration summary:", error);
      console.error("Error stack:", error instanceof Error ? error.stack : "No stack");
      return res.status(400).json({
        success: false,
        type: "simple",
        message: error instanceof Error ? error.message : "Failed to get registration summary",
        data: null,
      });
    }
  },
);

/**
 * POST /api/registration/enroll
 * Enroll a student in a course section
 */
registrationRouter.post(
  "/enroll",
  authenticate,
  requireRole(UserRole.Student),
  (req, res, next) => validateRequest(enrollSchema)(req, res, next),
  async (req: Request, res: Response) => {
    try {
      const studentId = req.user!._id;
      const { classNumber } = req.body;

      const result = await enrollStudent(studentId, classNumber);

      return res.status(200).json({
        success: true,
        type: "simple",
        message: result.status === "Enrolled" ? "Successfully enrolled" : "Added to waitlist",
        data: result,
      });
    } catch (error) {
      console.error("Error enrolling student:", error);
      return res.status(400).json({
        success: false,
        type: "simple",
        message: error instanceof Error ? error.message : "Failed to enroll",
        data: null,
      });
    }
  },
);

/**
 * POST /api/registration/drop
 * Drop a student from a course section
 */
registrationRouter.post(
  "/drop",
  authenticate,
  requireRole(UserRole.Student),
  (req, res, next) => validateRequest(dropSchema)(req, res, next),
  async (req: Request, res: Response) => {
    try {
      const studentId = req.user!._id;
      const { classNumber } = req.body;

      const result = await dropStudent(studentId, classNumber);

      return res.status(200).json({
        success: true,
        type: "simple",
        message: "Successfully dropped",
        data: result,
      });
    } catch (error) {
      console.error("Error dropping student:", error);
      return res.status(400).json({
        success: false,
        type: "simple",
        message: error instanceof Error ? error.message : "Failed to drop",
        data: null,
      });
    }
  },
);

/**
 * GET /api/registration/window?semesterId=1258
 * Get registration window for a student
 */
registrationRouter.get(
  "/window",
  authenticate,
  requireRole(UserRole.Student),
  (req, res, next) => validateRequest(summarySchema)(req, res, next),
  async (req: Request, res: Response) => {
    try {
      const studentId = req.user!._id;
      const { semesterId } = req.query as { semesterId: string };
      const semesterIdNum = parseInt(semesterId, 10);

      const window = await getRegistrationWindow(studentId, semesterIdNum);

      return res.status(200).json({
        success: true,
        type: "simple",
        message: "Registration window retrieved successfully",
        data: window,
      });
    } catch (error) {
      console.error("Error getting registration window:", error);
      return res.status(400).json({
        success: false,
        type: "simple",
        message: error instanceof Error ? error.message : "Failed to get registration window",
        data: null,
      });
    }
  },
);

// Schema for GPNC request
const gpncSchema = z.object({
  body: z.object({
    entryId: z.string(),
    thresholdGrade: z.string().nullable(),
  }),
  query: z.object({}),
  params: z.object({}),
});

/**
 * POST /api/registration/gpnc
 * Select or remove GPNC option for a course
 * Students can select for themselves, Registrars can select on behalf of students
 */
registrationRouter.post(
  "/gpnc",
  authenticate,
  (req, res, next) => validateRequest(gpncSchema)(req, res, next),
  async (req: Request, res: Response) => {
    try {
      // For registrars viewing as a student, we need to get the actual student ID from the entry
      // For students, use their own ID
      const { entryId, thresholdGrade } = req.body;

      // Get the student ID - either from auth (if student) or from the entry ownership (if registrar)
      let studentId = req.user!._id;

      // If user is not a student, find the owner of this entry
      if (req.user!.role !== UserRole.Student) {
        // Registrars can perform GPNC on behalf of students
        // Find the entry to get its owner
        const entry = await StudentSemesterEntryModel.findById(entryId);
        if (!entry) {
          return res.status(404).json({
            success: false,
            type: "simple",
            message: "Course entry not found",
            data: null,
          });
        }

        // Find which student owns this entry
        const studentSemester = await StudentSemesterModel.findOne({ courses: entryId });
        if (!studentSemester) {
          return res.status(404).json({
            success: false,
            type: "simple",
            message: "Student semester not found",
            data: null,
          });
        }

        const academicRecord = await AcademicRecordModel.findOne({
          $or: [{ plannedSchedules: studentSemester._id }, { completedSemesters: studentSemester._id }],
        });

        if (!academicRecord) {
          return res.status(404).json({
            success: false,
            type: "simple",
            message: "Academic record not found",
            data: null,
          });
        }

        studentId = String((academicRecord as unknown as { user: unknown }).user);
      }

      const result = await selectGPNC(studentId, entryId, thresholdGrade);

      return res.status(200).json({
        success: true,
        type: "simple",
        message: result.message,
        data: result.entry,
      });
    } catch (error) {
      console.error("Error selecting GPNC:", error);
      return res.status(400).json({
        success: false,
        type: "simple",
        message: error instanceof Error ? error.message : "Failed to select GPNC",
        data: null,
      });
    }
  },
);

export default registrationRouter;
