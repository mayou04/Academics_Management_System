import express, { type Request, type Response } from "express";
import { authenticate, requireRole } from "@/auth/auth.middleware";

import * as programService from "./programs.service";
import * as programRepo from "./programs.repository";
import { isWithinDeclarationPeriod } from "./programs.validation";
import { getStudentDegreeStatus } from "./degree-status.service";

import { type Student } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { UserRole } from "@shared/user";
import { ProgramType } from "@shared/academic";

const programRouter = express.Router();

// Protect all program routes with authentication
programRouter.use(authenticate);

// should be much more specific meaning:
// declare major
// declare minor
// declare aoi

// idk about approvals though

/**
 * Program Declaration Routes (Student-facing)
POST /programs/major/declare - Declare a major

Body: { programCode, effectiveTerm? }
Validates 2-major limit, admission requirements, CEAS transfer rules
Creates a pending or approved declaration
POST /programs/minor/declare - Declare a minor

Body: { programCode, effectiveTerm? }
Validates 3-minor limit, admission requirements
Creates declaration
POST /programs/aoi/declare - Declare an area of interest

Body: { programCode }
Creates AOI declaration (no approval needed)
DELETE /programs/major/:programId/drop - Drop a major

Removes major declaration (may need advisor approval)
DELETE /programs/minor/:programId/drop - Drop a minor

Removes minor declaration
GET /programs/my-programs - Get current student's declared programs

Returns all majors, minors, AOIs for authenticated student
 */

export interface DeclareProgramBody {
  programName: string;
  programCode?: string;
}

/**
 * Get all available majors
 * Returns a list of all majors that can be declared
 */
programRouter.get("/majors", async (_req: Request, res: Response) => {
  try {
    const majors = await programRepo.getAvailablePrograms(ProgramType.Major);
    return res.status(200).json(ApiResponse.success("Majors retrieved successfully", majors, 200));
  } catch (error) {
    console.error("Error fetching majors:", error);
    return res.status(500).json(ApiResponse.fail("Failed to fetch majors", 500));
  }
});

/**
 * Get all available minors
 * Returns a list of all minors that can be declared
 */
programRouter.get("/minors", async (_req: Request, res: Response) => {
  try {
    const minors = await programRepo.getAvailablePrograms(ProgramType.Minor);
    return res.status(200).json(ApiResponse.success("Minors retrieved successfully", minors, 200));
  } catch (error) {
    console.error("Error fetching minors:", error);
    return res.status(500).json(ApiResponse.fail("Failed to fetch minors", 500));
  }
});

/**
 * Declare a major
 * Requires authentication and student role
 * Creates a pending program declaration request that requires advisor approval
 */
programRouter.post(
  "/major/declare",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<object, object, DeclareProgramBody>, res: Response) => {
    try {
      // Academic calendar validation is handled at the service/validation layer
      // Admission requirements are flagged for advisor review (advisors can waive)
      // Auto-refresh: Frontend should poll or use WebSockets for real-time updates
      // - Option 1: Frontend polls GET /advisors/declarations every 30-60 seconds
      // - Option 2: Add WebSocket/SSE support for real-time push notifications
      // - Option 3: Include lastModified timestamp in responses for optimistic updates
      if (!(await isWithinDeclarationPeriod()).valid === false) {
        return res.status(400).json(ApiResponse.fail("Program declarations are not allowed at this time", 400));
      }

      const student = req.user as Student;
      const { programName, programCode } = req.body;

      // console.log("Declaration request for major:", programName, programCode);
      // Validate input
      if (!programName || programName.trim().length === 0) {
        return res.status(400).json(ApiResponse.fail("Program name is required", 400));
      }

      // console.log("Declaration request for pass major:", programName, programCode);

      // Call service to handle business logic
      const result = await programService.declareProgram(student, {
        programName,
        programCode,
        type: ProgramType.Major,
      });
      // console.log("Declaration result:", result);
      if (!result.success) {
        return res.status(400).json(ApiResponse.fail(result.message, 400));
      }

      return res.status(201).json(ApiResponse.success(result.message, result.declaration, 201));
    } catch (error) {
      console.error("Error declaring major:", error);
      return res.status(500).json(ApiResponse.fail("Failed to declare major", 500));
    }
  },
);

/**
 * Declare a minor
 * Requires authentication and student role
 * Creates a pending program declaration request that requires advisor approval
 */
programRouter.post(
  "/minor/declare",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<object, object, DeclareProgramBody>, res: Response) => {
    try {
      // Academic calendar validation is handled at the service/validation layer
      // Admission requirements are flagged for advisor review (advisors can waive)
      // Auto-refresh: Frontend should poll or use WebSockets for real-time updates
      // - Option 1: Frontend polls GET /advisors/declarations every 30-60 seconds
      // - Option 2: Add WebSocket/SSE support for real-time push notifications
      // - Option 3: Include lastModified timestamp in responses for optimistic updates
      if (!(await isWithinDeclarationPeriod()).valid) {
        return res.status(400).json(ApiResponse.fail("Program declarations are not allowed at this time", 400));
      }

      const student = req.user as Student;
      const { programName, programCode } = req.body;

      // Validate input
      if (!programName || programName.trim().length === 0) {
        return res.status(400).json(ApiResponse.fail("Program name is required", 400));
      }

      // Call service to handle business logic
      const result = await programService.declareProgram(student, {
        programName,
        programCode,
        type: ProgramType.Minor,
      });

      if (!result.success) {
        return res.status(400).json(ApiResponse.fail(result.message, 400));
      }

      return res.status(201).json(ApiResponse.success(result.message, result.declaration, 201));
    } catch (error) {
      console.error("Error declaring minor:", error);
      return res.status(500).json(ApiResponse.fail("Failed to declare minor", 500));
    }
  },
);

/**
 * Drop a major
 * Requires authentication and student role
 * Removes the major from the student's academic record and creates audit log entry
 */
programRouter.delete(
  "/major/:programId",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<{ programId: string }, object, { reason?: string }>, res: Response) => {
    try {
      if (!(await isWithinDeclarationPeriod()).valid) {
        return res.status(400).json(ApiResponse.fail("Program drops are not allowed at this time", 400));
      }

      const student = req.user as Student;
      const { programId } = req.params;
      const { reason } = req.body;

      // Validate input
      if (!programId || programId.trim().length === 0) {
        return res.status(400).json(ApiResponse.fail("Program ID is required", 400));
      }

      // Call service to handle business logic
      const result = await programService.dropProgram(student, programId, reason);

      if (!result.success) {
        return res.status(400).json(ApiResponse.fail(result.message, 400));
      }

      return res.status(200).json(ApiResponse.success(result.message, null, 200));
    } catch (error) {
      console.error("Error dropping major:", error);
      return res.status(500).json(ApiResponse.fail("Failed to drop major", 500));
    }
  },
);

/**
 * Drop a minor
 * Requires authentication and student role
 * Removes the minor from the student's academic record and creates audit log entry
 */
programRouter.delete(
  "/minor/:programId",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<{ programId: string }, object, { reason?: string }>, res: Response) => {
    try {
      if (!(await isWithinDeclarationPeriod()).valid) {
        return res.status(400).json(ApiResponse.fail("Program drops are not allowed at this time", 400));
      }

      const student = req.user as Student;
      const { programId } = req.params;
      const { reason } = req.body;

      // Validate input
      if (!programId || programId.trim().length === 0) {
        return res.status(400).json(ApiResponse.fail("Program ID is required", 400));
      }

      // Call service to handle business logic
      const result = await programService.dropProgram(student, programId, reason);

      if (!result.success) {
        return res.status(400).json(ApiResponse.fail(result.message, 400));
      }

      return res.status(200).json(ApiResponse.success(result.message, null, 200));
    } catch (error) {
      console.error("Error dropping minor:", error);
      return res.status(500).json(ApiResponse.fail("Failed to drop minor", 500));
    }
  },
);

/**
 * Cancel a pending program declaration
 * Requires authentication and student role
 * Removes the pending declaration request before it's approved
 */
programRouter.delete(
  "/declaration/:declarationId",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<{ declarationId: string }>, res: Response) => {
    try {
      if (!(await isWithinDeclarationPeriod()).valid) {
        return res.status(400).json(ApiResponse.fail("Declaration cancellations are not allowed at this time", 400));
      }

      const student = req.user as Student;
      const { declarationId } = req.params;

      // Validate input
      if (!declarationId || declarationId.trim().length === 0) {
        return res.status(400).json(ApiResponse.fail("Declaration ID is required", 400));
      }

      // Call service to handle business logic
      const result = await programService.cancelPendingDeclaration(student, declarationId);

      if (!result.success) {
        return res.status(400).json(ApiResponse.fail(result.message, 400));
      }

      return res.status(200).json(ApiResponse.success(result.message, null, 200));
    } catch (error) {
      console.error("Error canceling declaration:", error);
      return res.status(500).json(ApiResponse.fail("Failed to cancel declaration", 500));
    }
  },
);

/**
 * GET /programs/degree-status
 * Get detailed degree requirement status for the authenticated student
 * Returns admission and degree requirement status for all declared programs
 */
programRouter.get("/degree-status", requireRole(UserRole.Student), async (req: Request, res: Response) => {
  try {
    const student = req.user as Student;

    // Get detailed degree status
    const degreeStatus = await getStudentDegreeStatus(student);

    return res.status(200).json(ApiResponse.success("Degree status retrieved successfully", degreeStatus, 200));
  } catch (error) {
    console.error("Error getting degree status:", error);
    return res.status(500).json(ApiResponse.fail("Failed to retrieve degree status", 500));
  }
});

/**
 * GET /programs/degree-status/:sbuId
 * Get detailed degree requirement status for a specific student by SBU_ID
 * Returns admission and degree requirement status for all declared programs
 * Accessible by advisors, registrars, or the student themselves
 */
programRouter.get("/degree-status/:sbuId", authenticate, async (req: Request, res: Response) => {
  try {
    const { sbuId } = req.params;
    const currentUser = req.user!;

    // Parse SBU_ID
    const targetSbuId = parseInt(sbuId, 10);
    if (isNaN(targetSbuId)) {
      return res.status(400).json(ApiResponse.fail("Invalid SBU_ID", 400));
    }

    // Authorization: Students can only view their own, advisors/registrars can view anyone
    const currentUserRole = String(currentUser.role).toLowerCase();
    const isAuthorized =
      currentUser.SBU_ID === targetSbuId ||
      currentUserRole === UserRole.Registrar.toLowerCase() ||
      currentUserRole === UserRole.AcademicAdvisor.toLowerCase();

    if (!isAuthorized) {
      return res.status(403).json(ApiResponse.fail("Access denied", 403));
    }

    // Fetch the target student
    const { UserModel } = await import("@/db/models");
    const targetUser = await UserModel.findOne({ SBU_ID: targetSbuId })
      .populate({
        path: "academicRecord",
        populate: [
          { path: "programs" },
          { path: "plannedPrograms" },
          { path: "degreeRequirementWaivers" },
          {
            path: "completedSemesters",
            populate: {
              path: "courses",
              populate: {
                path: "courseSection",
                populate: {
                  path: "course",
                },
              },
            },
          },
        ],
      })
      .exec();

    if (!targetUser || String(targetUser.role).toLowerCase() !== UserRole.Student.toLowerCase()) {
      return res.status(404).json(ApiResponse.fail("Student not found", 404));
    }

    // Ensure plain object for Student type
    const student: Student = (typeof targetUser.toObject === "function"
      ? targetUser.toObject()
      : targetUser) as unknown as Student;

    // Get detailed degree status
    const degreeStatus = await getStudentDegreeStatus(student);

    return res.status(200).json(ApiResponse.success("Degree status retrieved successfully", degreeStatus, 200));
  } catch (error) {
    console.error("Error getting degree status:", error);
    return res.status(500).json(ApiResponse.fail("Failed to retrieve degree status", 500));
  }
});

export default programRouter;
