import type { ProgramDeclarationRequest } from "@app-types";
import { RequestStatus, ProgramType, CollegeType, LogAction } from "@app-types/enums";
import { Types } from "mongoose";
import { AcademicAdvisorModel } from "../db/user.schema";
import {
  ProgramDeclarationRequestModel,
  ProgramModel,
  AcademicRecordModel,
  LogEntryModel,
} from "../db/academic.schema";
import dateService from "@/date/date.service";

/**
 * Type for advisor requests (currently only program declarations)
 */
export type AdvisorRequest = ProgramDeclarationRequest & { requestType: "programDeclaration" };

interface PopulatedProgram {
  _id: string;
  type: ProgramType;
  name: string;
  programCode?: string;
  admissionRequisite?: unknown;
  degreeRequisite: unknown;
  effectiveSemester: number;
  waivers?: unknown[];
  createdAt?: Date;
  updatedAt?: Date;
  college: CollegeType;
}

/**
 * Get all pending program declaration requests for an advisor
 *
 * @param advisorId - The advisor's user ID
 * @returns Array of pending program declaration requests
 */
export async function getAdvisorRequests(advisorId: string): Promise<AdvisorRequest[]> {
  // Fetch the advisor user to get their request arrays
  // Note: With Mongoose discriminators, fields like programDeclarationRequests are stored at root level
  const advisor = await AcademicAdvisorModel.findById(advisorId).lean();

  if (!advisor) {
    throw new Error("Advisor not found");
  }

  const requests: AdvisorRequest[] = [];

  // Type assertion helper for discriminated union
  type AdvisorDoc = { programDeclarationRequests: string[] };
  const advisorDoc = advisor as unknown as AdvisorDoc;

  // Fetch program declaration requests
  // For AcademicAdvisor discriminator, programDeclarationRequests is at root level
  if (advisorDoc.programDeclarationRequests) {
    const programRequests = await ProgramDeclarationRequestModel.find({
      _id: { $in: advisorDoc.programDeclarationRequests },
      status: "Pending", // Only show pending requests
    })
      .populate("student", "name email SBU_ID")
      .populate("program", "name type college department programCode")
      .lean();

    requests.push(
      ...programRequests.map((req) => {
        // Convert Map to plain object for approvals
        const approvalsObj: Record<string, boolean> = {};
        if (req.approvals && typeof req.approvals === "object") {
          if (req.approvals instanceof Map) {
            req.approvals.forEach((value, key) => {
              approvalsObj[key] = value;
            });
          } else {
            Object.assign(approvalsObj, req.approvals);
          }
        }

        let programField: string | PopulatedProgram;
        function isPopulatedProgram(obj: any): obj is PopulatedProgram {
          return (
            obj &&
            typeof obj === "object" &&
            typeof obj._id === "string" &&
            typeof obj.name === "string" &&
            typeof obj.type === "string" &&
            typeof obj.effectiveSemester === "number" &&
            typeof obj.college === "string"
          );
        }
        if (typeof req.program === "string" || req.program instanceof Types.ObjectId) {
          programField = req.program.toString();
        } else if (isPopulatedProgram(req.program)) {
          programField = req.program;
        } else {
          programField = "";
        }

        return {
          _id: req._id.toString(),
          student: typeof req.student === "object" && req.student ? req.student._id?.toString() : undefined,
          program: programField,
          effectiveSemester: req.effectiveSemester,
          isApproved: req.isApproved,
          approvals: approvalsObj,
          status: (req.status || "Pending") as RequestStatus,
          createdAt: req.createdAt ? new Date(req.createdAt) : undefined,
          updatedAt: req.updatedAt ? new Date(req.updatedAt) : undefined,
          requestType: "programDeclaration" as const,
        };
      }),
    );
  }

  // Sort by creation date (newest first)
  return requests.sort((a, b) => {
    const dateA = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const dateB = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return dateB - dateA;
  });
}

/**
 * Approve or reject a program declaration request
 * When an advisor approves/rejects:
 * 1. Find which approval field this advisor can fulfill (department_X or college_X)
 * 2. Update that field with the advisor's decision
 * 3. Remove request from ALL advisors who can fulfill that same field
 * 4. If all fields are approved, finalize the declaration (add to student's record)
 * 5. If rejected, mark status as Denied and remove from advisors
 */
export async function updateProgramDeclarationApproval(
  requestId: string,
  advisorId: string,
  approved: boolean,
): Promise<void> {
  // Fetch request with populated program
  const request = await ProgramDeclarationRequestModel.findById(requestId).populate("program");
  if (!request) {
    throw new Error("Request not found");
  }

  // Fetch the advisor making the decision
  const advisor = await AcademicAdvisorModel.findById(advisorId).lean();
  if (!advisor) {
    throw new Error("Advisor not found");
  }

  // Determine which approval field this advisor can fulfill
  let approvalKey: string | null = null;
  const program = request.program as unknown as PopulatedProgram;

  // Check department advisor
  const programCode = program?.programCode || program?.name;
  const deptKey = `department_${programCode}`;
  if (advisor.level === "department" && advisor.academicUnit?.includes(programCode)) {
    approvalKey = deptKey;
  }

  // Check college advisor (CEAS)
  const collegeKey = `college_${program?.college}`;
  if (advisor.level === "college" && advisor.academicUnit?.includes(program?.college)) {
    approvalKey = collegeKey;
  }

  if (!approvalKey) {
    throw new Error("Advisor is not authorized to approve this request");
  }

  // If REJECTED: Mark as Denied and remove from advisors
  if (!approved) {
    request.approvals.set(approvalKey, false);

    // Convert Map to plain object for database update
    const approvalsObject =
      request.approvals instanceof Map ? Object.fromEntries(request.approvals) : request.approvals;

    await ProgramDeclarationRequestModel.findByIdAndUpdate(requestId, {
      status: RequestStatus.Denied,
      approvals: approvalsObject,
    });
    // Remove from all advisors' arrays since it's now denied
    await AcademicAdvisorModel.updateMany(
      { programDeclarationRequests: requestId },
      { $pull: { programDeclarationRequests: requestId } },
    );

    return;
  }

  // If APPROVED: Update the approval field and remove from advisors who fulfill this field
  request.approvals.set(approvalKey, approved);

  // Convert Map to plain object for database update
  const approvalsObject = request.approvals instanceof Map ? Object.fromEntries(request.approvals) : request.approvals;

  await ProgramDeclarationRequestModel.findByIdAndUpdate(requestId, {
    approvals: approvalsObject,
  });

  // Find all advisors who can fulfill this same approval field and remove request from them
  const advisorsToUpdate: string[] = [];

  if (approvalKey.startsWith("department_")) {
    const dept = approvalKey.replace("department_", "");
    const deptAdvisors = await AcademicAdvisorModel.find({
      level: "department",
      academicUnit: { $in: [dept] },
    }).lean();
    advisorsToUpdate.push(...deptAdvisors.map((a) => a._id.toString()));
  } else if (approvalKey.startsWith("college_")) {
    const college = approvalKey.replace("college_", "");
    const collegeAdvisors = await AcademicAdvisorModel.find({
      level: "college",
      academicUnit: { $in: [college] },
    }).lean();
    advisorsToUpdate.push(...collegeAdvisors.map((a) => a._id.toString()));
  }

  // Remove this request from those advisors
  await AcademicAdvisorModel.updateMany(
    { _id: { $in: advisorsToUpdate } },
    { $pull: { programDeclarationRequests: requestId } },
  );

  // Check if all required approvals are complete
  // Convert approvals Map to array of values for checking
  const approvalValues =
    request.approvals instanceof Map ? Array.from(request.approvals.values()) : Object.values(request.approvals);

  const allApproved = approvalValues.every((val) => val === true);

  if (allApproved) {
    // Finalize the declaration - add program to student's record
    await finalizeDeclaration(request);

    // Convert Map to plain object for database update
    const approvalsObject =
      request.approvals instanceof Map ? Object.fromEntries(request.approvals) : request.approvals;

    // Update status and isApproved in database directly
    await ProgramDeclarationRequestModel.findByIdAndUpdate(requestId, {
      isApproved: true,
      status: RequestStatus.Approved,
      approvals: approvalsObject,
    });
  } else {
    // Save partial approval
    const approvalsObject =
      request.approvals instanceof Map ? Object.fromEntries(request.approvals) : request.approvals;

    await ProgramDeclarationRequestModel.findByIdAndUpdate(requestId, {
      approvals: approvalsObject,
    });
  }
}

/**
 * Finalize a program declaration by adding it to the student's academic record
 * This is called when all required approvals are complete
 */
async function finalizeDeclaration(request: {
  _id: Types.ObjectId | string;
  program: Types.ObjectId | string;
  student: Types.ObjectId | string;
}): Promise<void> {
  const program = await ProgramModel.findById(request.program);
  if (!program) {
    throw new Error("Program not found");
  }

  const academicRecord = await AcademicRecordModel.findOne({
    programDeclarationRequests: request._id,
  });

  if (!academicRecord) {
    throw new Error("Academic record not found");
  }

  // Add program to the appropriate field
  if (program.type === ProgramType.Major) {
    if (!academicRecord.declaredMajors.includes(program.programCode || program.name)) {
      academicRecord.declaredMajors.push(program.programCode || program.name);
    }
  } else if (program.type === ProgramType.Minor) {
    if (!academicRecord.declaredMinors.includes(program.programCode || program.name)) {
      academicRecord.declaredMinors.push(program.programCode || program.name);
    }
  }

  // Add program reference to programs array
  const programId = typeof request.program === "string" ? request.program : request.program.toString();
  if (!academicRecord.programs.some((p) => p.toString() === programId)) {
    // TODO: not sure if the below line is correct - Wilson
    academicRecord.programs.push(programId);
  }

  // Remove the declaration request from the academic record since it's now approved
  academicRecord.programDeclarationRequests = academicRecord.programDeclarationRequests.filter(
    (reqId) => reqId.toString() !== request._id.toString(),
  );

  await academicRecord.save();

  // Create audit log entry directly
  const logEntry = await LogEntryModel.create({
    action: LogAction.DECLARE_PROGRAM,
    note: `Declared ${program.type}: ${program.name} (${program.programCode || "N/A"})`,
    performingUser: request.student,
    student: request.student,
    createdAt: dateService.now(),
  });

  // Add to audit log
  await AcademicRecordModel.findByIdAndUpdate(academicRecord._id, {
    $addToSet: { auditLog: logEntry._id },
  });
}
