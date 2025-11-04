import { authenticate, requireRole } from "@/middleware/auth.middleware";
import { ApiResponse, type Student } from "@app-types";
import express, { type Request, type Response } from "express";
import { ProgramType, UserRole } from "../../../types/enums";
import * as programService from "./programs.service";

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

// TODO: need to call the auth middleware for all these paths
// need to also know the role of the user a

export interface DeclareProgramBody {
  programName: string;
  programCode?: string;
}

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
      // TODO: implement academic calendar date checks
      // TODO: check program admission requirements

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
        type: ProgramType.Major,
      });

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
 * Declare a major
 * Requires authentication and student role
 * Creates a pending program declaration request that requires advisor approval
 */
programRouter.post(
  "/minor/declare",
  authenticate,
  requireRole(UserRole.Student),
  async (req: Request<object, object, DeclareProgramBody>, res: Response) => {
    try {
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
      console.error("Error declaring major:", error);
      return res.status(500).json(ApiResponse.fail("Failed to declare major", 500));
    }
  },
);

export default programRouter;
