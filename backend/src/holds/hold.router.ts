import { z } from "zod";
import express, { type Router, type Request, type Response } from "express";
import { validateRequest } from "@/utils/httpHandlers";

import { AccountHoldModel, AcademicRecordModel, LogEntryModel, UserModel } from "@/db/models"; // TODO: refactor to repo
import { authenticate } from "@/auth/auth.middleware";

import { HoldType } from "./hold.types";
import { AcademicAdvisor } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { LogAction } from "@/audit-log/log.types";
import { UserRole, AdvisorLevel } from "@shared/user";

export const requestSchemas = {
  placeHold: z.object({
    body: z.object({
      studentSBU_ID: z.number(),
      type: z.nativeEnum(HoldType),
      description: z.string().min(1),
      department: z.string().min(1),
      note: z.string().optional().default(""),
    }),
  }),
  removeHold: z.object({
    params: z.object({
      holdId: z.string(),
    }),
    body: z.object({
      studentSBU_ID: z.number(),
    }),
  }),
};

const holdRouter: Router = express.Router();

/**
 * POST /api/holds - Place a hold on a student account
 * Scope validation:
 * - Advisors: university-level (any student), college-level (same college), department-level (student's declared majors)
 * - Registrars: any student (financial holds only)
 *
 * TODO: Add more granular role-based authorization
 * - Consider adding requireRole(UserRole.AcademicAdvisor, UserRole.Registrar) middleware
 * - Validate hold type matches user role (Advisors->ADVISING, Registrars->FINANCIAL)
 */
holdRouter.post("/", authenticate, validateRequest(requestSchemas.placeHold), async (req: Request, res: Response) => {
  try {
    const { studentSBU_ID, type, description, department, note } = req.body;

    // Get current user from session (req.user is populated by authenticate middleware)
    // TODO: Replace manual user lookup with req.user once proper typing is in place
    const currentUser = req.user;
    if (!currentUser) {
      const response = ApiResponse.fail("Unauthorized: User not found", 401);
      return res.status(response.statusCode).json(response);
    }

    // Verify user role
    if (currentUser.role !== UserRole.AcademicAdvisor && currentUser.role !== UserRole.Registrar) {
      const response = ApiResponse.fail("Forbidden: Only advisors and registrars can place holds", 403);
      return res.status(response.statusCode).json(response);
    }

    // Verify hold type matches user role
    if (currentUser.role === UserRole.Registrar && type !== HoldType.FINANCIAL) {
      const response = ApiResponse.fail("Forbidden: Registrars can only place financial holds", 403);
      return res.status(response.statusCode).json(response);
    }

    if (currentUser.role === UserRole.AcademicAdvisor && type !== HoldType.ADVISING) {
      const response = ApiResponse.fail("Forbidden: Advisors can only place advising holds", 403);
      return res.status(response.statusCode).json(response);
    }

    // Get student
    const student = await UserModel.findOne({ SBU_ID: studentSBU_ID }).lean();
    if (!student) {
      const response = ApiResponse.fail("Student not found", 404);
      return res.status(response.statusCode).json(response);
    }

    if (student.role !== UserRole.Student) {
      const response = ApiResponse.fail("Target user is not a student", 400);
      return res.status(response.statusCode).json(response);
    }

    // Cast student for accessing discriminator fields
    const studentData = student as Record<string, unknown>;

    // Scope validation for advisors
    if (currentUser.role === UserRole.AcademicAdvisor) {
      const advisor = currentUser as unknown as AcademicAdvisor;
      const studentRecord = await AcademicRecordModel.findById(studentData.academicRecord).lean();

      if (advisor.level === AdvisorLevel.University) {
        // University-level advisor can place holds on any student
      } else if (advisor.level === AdvisorLevel.College) {
        // College-level advisor: student must be in same college
        const studentCollege = studentData.college as string | undefined;
        if (!studentCollege || !advisor.academicUnit.includes(studentCollege)) {
          const response = ApiResponse.fail(
            "Forbidden: College-level advisor can only place holds on students in their college",
            403,
          );
          return res.status(response.statusCode).json(response);
        }
      } else if (advisor.level === AdvisorLevel.Department) {
        // Department-level advisor: student must have declared major in advisor's department
        const studentMajors: string[] = Array.isArray(studentRecord?._programs)
          ? studentRecord._programs
              .filter(
                (p) =>
                  (typeof p.type === "string" ? p.type : String(p.type)) === "Major" &&
                  typeof p.code === "string" &&
                  p.code,
              )
              .map((p) => (typeof p.code === "string" ? p.code : ""))
          : [];
        const hasMatchingMajor = studentMajors.some((major) => advisor.academicUnit.includes(major));

        if (!hasMatchingMajor) {
          const response = ApiResponse.fail(
            "Forbidden: Department-level advisor can only place holds on students with declared majors in their department",
            403,
          );
          return res.status(response.statusCode).json(response);
        }
      }
    }

    // Create the hold
    const hold = await AccountHoldModel.create({
      type,
      description,
      department,
      note,
      placedByUser: currentUser.SBU_ID,
      placedAt: new Date(),
    });

    // Update student's academic record to include the hold
    if (!studentData.academicRecord) {
      const response = ApiResponse.fail("Student has no academic record", 400);
      return res.status(response.statusCode).json(response);
    }

    await AcademicRecordModel.findByIdAndUpdate(
      studentData.academicRecord,
      { $addToSet: { accountHolds: hold._id } },
      { new: true },
    );

    // Create audit log entry
    await LogEntryModel.create({
      action: LogAction.PLACE_HOLD,
      note: `${type} placed: ${description}`,
      performingUser: currentUser._id,
      student: student._id,
      target: {
        holdId: hold._id.toString(),
        type,
        description,
        department,
      },
    });

    const response = ApiResponse.success("Hold placed successfully", hold, 201);
    res.status(response.statusCode).json(response);
  } catch (err) {
    console.error("Error placing hold:", err);
    const response = ApiResponse.fail("Failed to place hold", 500, { error: [(err as Error).message] });
    res.status(response.statusCode).json(response);
  }
});

/**
 * DELETE /api/holds/:holdId - Remove a hold from a student account
 * Scope validation: Same as placement
 *
 * TODO: Add more granular role-based authorization
 * - Consider adding requireRole(UserRole.AcademicAdvisor, UserRole.Registrar) middleware
 * - Validate hold type matches user role (Advisors->ADVISING, Registrars->FINANCIAL)
 */
holdRouter.delete(
  "/:holdId",
  authenticate,
  validateRequest(requestSchemas.removeHold),
  async (req: Request, res: Response) => {
    try {
      const { holdId } = req.params;
      const { studentSBU_ID } = req.body;

      // Get current user from session (req.user is populated by authenticate middleware)
      // TODO: Replace manual user lookup with req.user once proper typing is in place
      const currentUser = req.user;
      if (!currentUser) {
        const response = ApiResponse.fail("Unauthorized: User not found", 401);
        return res.status(response.statusCode).json(response);
      }

      // Verify user role
      if (currentUser.role !== UserRole.AcademicAdvisor && currentUser.role !== UserRole.Registrar) {
        const response = ApiResponse.fail("Forbidden: Only advisors and registrars can remove holds", 403);
        return res.status(response.statusCode).json(response);
      }

      // Get the hold
      const hold = await AccountHoldModel.findById(holdId).lean();
      if (!hold) {
        const response = ApiResponse.fail("Hold not found", 404);
        return res.status(response.statusCode).json(response);
      }

      // Verify hold type matches user role
      if (currentUser.role === UserRole.Registrar && hold.type !== HoldType.FINANCIAL) {
        const response = ApiResponse.fail("Forbidden: Registrars can only remove financial holds", 403);
        return res.status(response.statusCode).json(response);
      }

      if (currentUser.role === UserRole.AcademicAdvisor && hold.type !== HoldType.ADVISING) {
        const response = ApiResponse.fail("Forbidden: Advisors can only remove advising holds", 403);
        return res.status(response.statusCode).json(response);
      }

      // Get student
      const student = await UserModel.findOne({ SBU_ID: studentSBU_ID }).lean();
      if (!student) {
        const response = ApiResponse.fail("Student not found", 404);
        return res.status(response.statusCode).json(response);
      }

      // Cast student for accessing discriminator fields
      const studentData = student as Record<string, unknown>;

      // Scope validation for advisors (same as placement)
      if (currentUser.role === UserRole.AcademicAdvisor) {
        const advisor = currentUser as unknown as AcademicAdvisor;
        const studentRecord = await AcademicRecordModel.findById(studentData.academicRecord).lean();

        if (advisor.level === AdvisorLevel.University) {
          // University-level advisor can remove holds from any student
        } else if (advisor.level === AdvisorLevel.College) {
          const studentCollege = studentData.college as string | undefined;
          if (!studentCollege || !advisor.academicUnit.includes(studentCollege)) {
            const response = ApiResponse.fail(
              "Forbidden: College-level advisor can only remove holds from students in their college",
              403,
            );
            return res.status(response.statusCode).json(response);
          }
        } else if (advisor.level === AdvisorLevel.Department) {
          const studentMajors: string[] = Array.isArray(studentRecord?._programs)
            ? studentRecord._programs
                .filter(
                  (p) =>
                    (typeof p.type === "string" ? p.type : String(p.type)) === "Major" &&
                    typeof p.code === "string" &&
                    p.code,
                )
                .map((p) => (typeof p.code === "string" ? p.code : ""))
            : [];
          const hasMatchingMajor = studentMajors.some((major) => advisor.academicUnit.includes(major));

          if (!hasMatchingMajor) {
            const response = ApiResponse.fail(
              "Forbidden: Department-level advisor can only remove holds from students with declared majors in their department",
              403,
            );
            return res.status(response.statusCode).json(response);
          }
        }
      }

      // Remove hold from student's academic record
      if (!studentData.academicRecord) {
        const response = ApiResponse.fail("Student has no academic record", 400);
        return res.status(response.statusCode).json(response);
      }

      await AcademicRecordModel.findByIdAndUpdate(
        studentData.academicRecord,
        { $pull: { accountHolds: hold._id } },
        { new: true },
      );

      // Delete the hold
      await AccountHoldModel.findByIdAndDelete(holdId);

      // Create audit log entry
      await LogEntryModel.create({
        action: LogAction.REMOVE_HOLD,
        note: `${hold.type} removed: ${hold.description}`,
        performingUser: currentUser._id,
        student: student._id,
        target: {
          holdId: hold._id.toString(),
          type: hold.type,
          description: hold.description,
          department: hold.department,
        },
      });

      const response = ApiResponse.success("Hold removed successfully", { holdId });
      res.status(response.statusCode).json(response);
    } catch (err) {
      console.error("Error removing hold:", err);
      const response = ApiResponse.fail("Failed to remove hold", 500, { error: [(err as Error).message] });
      res.status(response.statusCode).json(response);
    }
  },
);

export default holdRouter;
