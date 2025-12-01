import express, { type Router, type Request, type Response } from "express";
import { z } from "zod";
import { validateRequest } from "@/utils/httpHandlers";
import { ApiResponse } from "@shared/apiResponse";
import { StatusCodes } from "http-status-codes";
import { WaiverModel, UserModel } from "@/db/models";
import { StudentModel } from "@/db/user.schema";
import { WaiverType } from "@/requisites/requisite.types";
import type { HydratedDocument } from "mongoose";
import { Types } from "mongoose";

const waiverRouter: Router = express.Router();

// Schema for waiving a course requirement
const waiverRequestSchema = z.object({
  body: z.object({
    studentSbuId: z.number(),
    courseId: z.string(), // e.g., 'CSE 214'
    credits: z.number().optional(),
    grade: z.string().optional().default("P"),
    description: z.string().optional(),
    note: z.string().optional(),
  }),
});

// Schema for unwaiving a course requirement
const unwaiverRequestSchema = z.object({
  body: z.object({
    studentSbuId: z.number(),
    courseId: z.string(),
  }),
});

/**
 * POST /api/waivers/waive-course
 * Registrar waives a course requirement for a student
 */
waiverRouter.post("/waive-course", validateRequest(waiverRequestSchema), async (req: Request, res: Response) => {
  try {
    const { studentSbuId, courseId, credits, grade, description, note } = req.body;

    // Find student
    const student = await StudentModel.findOne({ SBU_ID: studentSbuId }).populate("academicRecord");
    if (!student) {
      return res.status(StatusCodes.NOT_FOUND).json(ApiResponse.fail("Student not found", StatusCodes.NOT_FOUND, {}));
    }

    if (
      !student.academicRecord ||
      typeof student.academicRecord === "string" ||
      student.academicRecord instanceof Types.ObjectId
    ) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json(ApiResponse.fail("Student has no academic record", StatusCodes.BAD_REQUEST, {}));
    }

    const academicRecord = student.academicRecord as HydratedDocument<{
      degreeRequirementWaivers?: Types.ObjectId[];
      auditLog?: unknown[];
      save: () => Promise<unknown>;
    }>;

    // Check if course is already waived
    const existingWaiver = await WaiverModel.findOne({
      _id: { $in: academicRecord.degreeRequirementWaivers || [] },
      courseId,
    });

    if (existingWaiver) {
      return res
        .status(StatusCodes.CONFLICT)
        .json(ApiResponse.fail("Course is already waived", StatusCodes.CONFLICT, {}));
    }

    // Get registrar name
    let registrarName = "Registrar";
    if (req.body.registrarSbuId) {
      const registrar = await UserModel.findOne({ SBU_ID: req.body.registrarSbuId });
      if (registrar && "name" in registrar) {
        registrarName = registrar.name;
      }
    }

    // Create waiver
    const waiver = await WaiverModel.create({
      type: WaiverType.DEGREEREQUIREMENT,
      description: description || "Waived course requirement: ",
      grantedByUser: req.body.registrarSbuId || 0, // TODO: Get from auth session
      courseId,
      credits: credits || 3,
      grade: grade || "P",
      note: note || "",
    });

    // Add waiver to academic record
    if (!academicRecord.degreeRequirementWaivers) {
      academicRecord.degreeRequirementWaivers = [];
    }
    academicRecord.degreeRequirementWaivers.push(waiver._id);

    // Add audit log entry
    if (!academicRecord.auditLog) {
      academicRecord.auditLog = [];
    }
    academicRecord.auditLog.push({
      action: "waived course requirement",
      field: "degreeRequirementWaivers",
      previousValue: null,
      newValue: { courseId, credits, grade },
      timestamp: new Date(),
      performedBy: registrarName,
      role: "registrar",
      note: note || "",
    });

    await academicRecord.save();

    return res
      .status(StatusCodes.OK)
      .json(ApiResponse.success("Course requirement waived successfully", { waiver }, StatusCodes.OK));
  } catch (err) {
    console.error("[waiverRouter] Error waiving course:", err);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json(ApiResponse.fail("Failed to waive course requirement", StatusCodes.INTERNAL_SERVER_ERROR, {}));
  }
});

/**
 * POST /api/waivers/unwaive-course
 * Registrar removes a course waiver for a student
 */
waiverRouter.post("/unwaive-course", validateRequest(unwaiverRequestSchema), async (req: Request, res: Response) => {
  try {
    const { studentSbuId, courseId } = req.body;

    // Find student
    const student = await StudentModel.findOne({ SBU_ID: studentSbuId }).populate("academicRecord");
    if (!student) {
      return res.status(StatusCodes.NOT_FOUND).json(ApiResponse.fail("Student not found", StatusCodes.NOT_FOUND, {}));
    }

    if (
      !student.academicRecord ||
      typeof student.academicRecord === "string" ||
      student.academicRecord instanceof Types.ObjectId
    ) {
      return res
        .status(StatusCodes.BAD_REQUEST)
        .json(ApiResponse.fail("Student has no academic record", StatusCodes.BAD_REQUEST, {}));
    }

    const academicRecord = student.academicRecord as HydratedDocument<{
      degreeRequirementWaivers?: Types.ObjectId[];
      auditLog?: unknown[];
      save: () => Promise<unknown>;
    }>;

    // Find and remove the waiver
    const waiver = await WaiverModel.findOne({
      _id: { $in: academicRecord.degreeRequirementWaivers || [] },
      courseId,
    });

    if (!waiver) {
      return res.status(StatusCodes.NOT_FOUND).json(ApiResponse.fail("Waiver not found", StatusCodes.NOT_FOUND, {}));
    }

    // Remove waiver from academic record
    academicRecord.degreeRequirementWaivers = (academicRecord.degreeRequirementWaivers || []).filter(
      (w: Types.ObjectId) => w.toString() !== waiver._id.toString(),
    );

    // Get registrar name
    let registrarName = "Registrar";
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const registrarSbuId = req.body.registrarSbuId || (req as any).user?.SBU_ID;
    if (registrarSbuId) {
      const registrar = await UserModel.findOne({ SBU_ID: registrarSbuId });
      if (registrar && "name" in registrar) {
        registrarName = registrar.name;
      }
    }

    // Add audit log entry
    if (!academicRecord.auditLog) {
      academicRecord.auditLog = [];
    }
    academicRecord.auditLog.push({
      action: "removed course waiver",
      field: "degreeRequirementWaivers",
      previousValue: { courseId },
      newValue: null,
      timestamp: new Date(),
      performedBy: registrarName,
      role: "registrar",
      note: "",
    });

    await academicRecord.save();
    await WaiverModel.deleteOne({ _id: waiver._id });

    return res
      .status(StatusCodes.OK)
      .json(ApiResponse.success("Course waiver removed successfully", {}, StatusCodes.OK));
  } catch (err) {
    console.error("[waiverRouter] Error removing waiver:", err);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json(ApiResponse.fail("Failed to remove course waiver", StatusCodes.INTERNAL_SERVER_ERROR, {}));
  }
});

/**
 * GET /api/waivers/student/:sbuId
 * Get all waivers for a student
 */
waiverRouter.get("/student/:sbuId", async (req: Request, res: Response) => {
  try {
    const sbuId = Number(req.params.sbuId);

    const student = await StudentModel.findOne({ SBU_ID: sbuId }).populate({
      path: "academicRecord",
      populate: {
        path: "degreeRequirementWaivers",
      },
    });

    if (!student) {
      return res.status(StatusCodes.NOT_FOUND).json(ApiResponse.fail("Student not found", StatusCodes.NOT_FOUND, {}));
    }

    const academicRecord = student.academicRecord;
    if (!academicRecord || typeof academicRecord === "string" || academicRecord instanceof Types.ObjectId) {
      return res.status(StatusCodes.OK).json(ApiResponse.success("No waivers found", { waivers: [] }, StatusCodes.OK));
    }

    const waivers = (academicRecord as { degreeRequirementWaivers?: unknown[] }).degreeRequirementWaivers || [];

    return res
      .status(StatusCodes.OK)
      .json(ApiResponse.success("Waivers retrieved successfully", { waivers }, StatusCodes.OK));
  } catch (err) {
    console.error("[waiverRouter] Error getting waivers:", err);
    return res
      .status(StatusCodes.INTERNAL_SERVER_ERROR)
      .json(ApiResponse.fail("Failed to retrieve waivers", StatusCodes.INTERNAL_SERVER_ERROR, {}));
  }
});

export default waiverRouter;
