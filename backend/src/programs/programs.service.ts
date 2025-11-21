export async function cancelPendingDeclaration(student: Student, declarationId: string) {
  // Cancel the pending declaration using repository logic
  try {
    await programRepo.cancelPendingDeclaration(declarationId);
    return {
      success: true,
      message: "Declaration cancelled successfully.",
    };
  } catch (e) {
    console.error("Failed to cancel pending declaration:", e);
    return {
      success: false,
      message: "Failed to cancel declaration.",
    };
  }
}
import { evaluate } from "@/requisites/requisite.service";
import { addLogEntry } from "@/audit-log/logentry.repository";

import * as userRepo from "@/users/user.repository";
import * as programRepo from "./programs.repository";
import type { DeclareProgramBody } from "./programs.router";

import { ProgramType, CollegeType } from "@shared/academic";
import type { AcademicAdvisor, Program, ProgramDeclarationRequest, Student } from "@app-types";
import type { AcademicRecord } from "@app-types";
import { LogAction } from "@/audit-log/log.types";
import { RequestStatus } from "@shared/request";

interface DeclareProgramRequest extends DeclareProgramBody {
  type: ProgramType;
}

interface DeclarationResult {
  success: boolean;
  message: string;
  declaration?: ProgramDeclarationRequest;
  requiresApprovals?: string[];
}

interface DropProgramResult {
  success: boolean;
  message: string;
}

/**
 * Check if declaring this CEAS program requires CEAS advisor approval
 * (student transferring into CEAS for the first time)
 */
function requiresCEASApproval(student: Student, newProgram: Program, existingPrograms: Program[]): boolean {
  const isNewProgramCEAS = newProgram.college === CollegeType.CEAS;
  if (!isNewProgramCEAS) {
    return false;
  }
  const hasExistingCEAS =
    student.college === CollegeType.CEAS || existingPrograms.some((p) => p.college === CollegeType.CEAS);

  // Requires CEAS advisor if declaring CEAS without existing CEAS program
  return isNewProgramCEAS && !hasExistingCEAS;
}

/**
 * Check if student meets program admission requirements
 *
 * NOTE: If requirements are not met, the declaration is still created and sent to advisors
 * Advisors can approve the declaration, which implicitly waives the unsatisfied requirements
 * When advisor approves, they can re-check requirements and note in audit log if waived
 */
async function checkAdmissionRequirements(
  program: Program,
  student: Student,
): Promise<{ meetsRequirements: boolean; message?: string }> {
  // No admission requirements
  if (!program.admissionRequisite || typeof program.admissionRequisite !== "object") {
    return { meetsRequirements: true };
  }

  // Get student's academic record
  if (!student.academicRecord || typeof student.academicRecord === "string") {
    return {
      meetsRequirements: false,
      message: "Cannot verify admission requirements: Academic record not found",
    };
  }

  // Type guard: ensure academicRecord is a valid AcademicRecord object
  const academicRecord =
    typeof student.academicRecord === "object" && student.academicRecord !== null ? student.academicRecord : undefined;
  // Strict type guard for AcademicRecord
  function isValidAcademicRecord(record: unknown): record is AcademicRecord {
    if (typeof record !== "object" || record === null) return false;
    const r = record as Record<string, unknown>;
    return (
      typeof r.cumulativeGpa === "number" &&
      typeof r.cumulativeCredits === "number" &&
      typeof r.graduationTerm === "number" &&
      typeof r.standing === "string" &&
      Array.isArray(r.programs)
    );
  }
  if (!isValidAcademicRecord(academicRecord)) {
    return {
      meetsRequirements: false,
      message: "Cannot verify admission requirements: Academic record not found or incomplete",
    };
  }

  // Create a dummy StudentSemester for evaluation (all required fields populated)
  const dummySemester = {
    termGpa: 0,
    credits: 0,
    courses: [],
    semester: 0,
    permissions: [],
    cumulativeGpa: 0,
    cumulativeCredits: 0,
  };

  try {
    // Evaluate admission requisite WITHOUT waivers - check actual student status
    // Waivers for admission requirements are granted implicitly when advisor approves declaration
    const meetsRequirements = await evaluate(
      program.admissionRequisite,
      academicRecord,
      dummySemester,
      "PREREQUISITE",
      {},
    );

    if (!meetsRequirements) {
      return {
        meetsRequirements: false,
        message: `You do not meet the admission requirements for ${program.name}. Department advisors will review your application and may approve despite unsatisfied requirements.`,
      };
    }

    return { meetsRequirements: true };
  } catch (error) {
    console.error("Error evaluating admission requirements:", error);
    return {
      meetsRequirements: false,
      message: "Unable to verify admission requirements. Please contact an advisor.",
    };
  }
}

/**
 * Validate major declaration and create pending request
 */
export async function declareProgram(student: Student, request: DeclareProgramRequest): Promise<DeclarationResult> {
  const { programName, programCode, type } = request;
  // 1. Find the latest version of the program
  const program = await programRepo.findLatestProgram(programName, type, programCode);

  if (!program) {
    return {
      success: false,
      message: `Program "${programName}" not found`,
    };
  }

  if (typeof student.academicRecord !== "object") {
    return {
      success: false,
      message: "Student academic record is not properly loaded",
    };
  }

  // Use only string IDs from request/persistence
  const studentId = student._id ?? "";
  const academicRecordId = typeof student.academicRecord === "string" ? student.academicRecord : undefined;
  if (!academicRecordId) {
    return {
      success: false,
      message: "Student academic record ID is missing or invalid.",
    };
  }
  const programCodeId = program.programCode ?? "";

  // 2. Check if student already has a declaration for this program
  const hasDeclaration = await programRepo.hasExistingDeclaration(studentId, programCodeId, academicRecordId);

  if (hasDeclaration) {
    return {
      success: false,
      message: `You already have a declaration for ${program.name}`,
    };
  }

  if (!student.academicRecord) {
    return {
      success: false,
      message: "Student has no academic record",
    };
  }

  // 4. Get existing approved programs and pending declarations
  const result = await decideProgramDecl(type, student);
  if (!result.success) {
    return result;
  }

  // 6. Check CEAS transfer rule
  const approvedPrograms = await programRepo.getApprovedPrograms(academicRecordId);
  const needsCEASApproval = requiresCEASApproval(student, program, approvedPrograms);

  // 6.5. Check admission requirements
  const admissionCheck = await checkAdmissionRequirements(program, student);

  let studentMessage = "";
  if (!admissionCheck.meetsRequirements) {
    studentMessage = ` ${admissionCheck.message}`;
  }

  // 7. Find appropriate advisors
  const programCodeForAdvisor = program.programCode || program.name;
  const departmentAdvisors = await userRepo.findDepartmentAdvisors(programCodeForAdvisor);

  let ceasAdvisors: AcademicAdvisor[] = [];
  if (needsCEASApproval && (type === ProgramType.Major || type === ProgramType.AOI)) {
    ceasAdvisors = await userRepo.findCollegeAdvisors(CollegeType.CEAS);
  }

  // 8. Create approvals map
  const approvals = new Map<string, boolean>();
  const requiredApprovals: string[] = [];

  // Always need department advisor approval
  const deptKey = `department_${programCodeForAdvisor}`;
  approvals.set(deptKey, false);
  requiredApprovals.push(`Department Advisor (${programCodeForAdvisor})`);

  // If CEAS transfer, need CEAS advisor approval
  if (needsCEASApproval) {
    approvals.set("college_CEAS", false);
    requiredApprovals.push("CEAS College Advisor");
  }

  // 9. Create the program declaration request
  const declaration = await programRepo.createProgramDeclaration(
    studentId,
    programCodeId,
    program.effectiveSemester.toString(),
    approvals,
  );

  // 10. Add declaration to student's academic record
  await programRepo.addDeclarationToAcademicRecord(academicRecordId, declaration._id);

  // 11. Assign declaration to all relevant advisors
  const allAdvisorIds = [
    ...departmentAdvisors.map((a: AcademicAdvisor) => a._id),
    ...ceasAdvisors.map((a: AcademicAdvisor) => a._id),
  ];

  await userRepo.assignDeclarationToAdvisors(declaration._id, allAdvisorIds);

  // 12. Return success with declaration details
  const decApprovals: Record<string, boolean> = Object.fromEntries(declaration.approvals);
  return {
    success: true,
    message: `Program declaration for ${program.name} submitted successfully. Awaiting approval from: ${requiredApprovals.join(", ")}.${studentMessage}`,
    declaration: {
      program: {
        name: program.name,
        programCode: program.programCode,
        effectiveSemester: program.effectiveSemester,
        type: program.type,
        college: program.college,
        degreeRequisite: program.degreeRequisite ?? undefined,
      },
      approvals: decApprovals,
      effectiveSemester: program.effectiveSemester,
      isApproved: false,
      status: declaration.status as RequestStatus,
      createdAt: declaration.createdAt,
    },
    requiresApprovals: requiredApprovals,
  };
}

/**
 * decides if student can declare program based on count
 * @param type Minor/Major
 * @param student the student to decide
 * @returns whether the student can declare the program or not
 */
async function decideProgramDecl(type: ProgramType, student: Student): Promise<DeclarationResult> {
  if (type === ProgramType.Major) {
    if ((await countMajors(student)) >= 2) {
      return {
        success: false,
        message: "You have reached the maximum of 2 majors. Please drop a major before declaring a new one.",
      };
    }
    return {
      success: true,
      message: "",
    };
  } else if (type === ProgramType.Minor) {
    if ((await countMinors(student)) >= 3) {
      return {
        success: false,
        message: "You have reached the maximum of 3 minors. Please drop a minor before declaring a new one.",
      };
    }
    return {
      success: true,
      message: "",
    };
  }
  return {
    success: false,
    message: "Invalid program type",
  };
}

async function countMajors(student: Student) {
  const academicRecordId = typeof student.academicRecord === "string" ? student.academicRecord : undefined;
  if (!academicRecordId) return 0;
  const approvedPrograms = await programRepo.getApprovedPrograms(academicRecordId);
  const pendingDeclarations = await programRepo.getProgramDeclarations(student._id);

  const approvedMajors = approvedPrograms.filter((p) => p.type === ProgramType.Major);
  const pendingMajors = pendingDeclarations.filter(
    (p) => p.program && p.program.type === ProgramType.Major && p.status === RequestStatus.Pending,
  );

  return approvedMajors.length + pendingMajors.length;
}

async function countMinors(student: Student) {
  const academicRecordId = typeof student.academicRecord === "string" ? student.academicRecord : undefined;
  if (!academicRecordId) return 0;
  const approvedPrograms = await programRepo.getApprovedPrograms(academicRecordId);
  const pendingDeclarations = await programRepo.getProgramDeclarations(student._id);

  const approvedMajors = approvedPrograms.filter((p) => p.type === ProgramType.Minor);
  const pendingMajors = pendingDeclarations.filter(
    (p) => p.program && p.program.type === ProgramType.Minor && p.status === RequestStatus.Pending,
  );

  return approvedMajors.length + pendingMajors.length;
}

/**
 * Drop (remove) a program from a student's academic record
 * Creates an audit log entry documenting the removal
 */

export async function dropProgram(
  studentId: string,
  programCode: string,
  academicRecordId: string,
): Promise<DropProgramResult> {
  // Remove the program from the student's academic record
  await programRepo.removeProgramFromAcademicRecord(academicRecordId, programCode);

  // Fetch the student object
  let student: Student | null = null;
  try {
    const user = await userRepo.getStudentById(studentId);
    student = user as Student;
  } catch (e) {
    console.error("Failed to fetch student for audit log entry:", e);
  }

  // Create an audit log entry (if audit log system is available)
  if (student) {
    try {
      await addLogEntry(student, {
        action: LogAction.REMOVE_PROGRAM,
        note: `Program ${programCode} dropped from academic record.`,
        performingUser: studentId,
        target: { programCode },
      });
    } catch (e) {
      // Log error but do not fail the operation
      console.error("Failed to create audit log entry for dropProgram:", e);
    }
  }

  return {
    success: true,
    message: `Program ${programCode} dropped successfully from academic record.`,
  };
}
