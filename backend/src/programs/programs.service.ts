import * as userRepo from "@/users/user.repository";
import type { AcademicAdvisor, Program, ProgramDeclarationRequest, Student } from "@app-types";
import { CollegeType, ProgramType, LogAction, RequestStatus } from "@app-types/enums";
import * as programRepo from "./programs.repository";
import type { DeclareProgramBody } from "./programs.router";
import { evaluate } from "@/requisites/requisite.service";
import { addLogEntry } from "@/audit-log/logentry.repository";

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
  if (!program.admissionRequisite) {
    return { meetsRequirements: true };
  }

  // Get student's academic record
  if (!student.academicRecord || typeof student.academicRecord === "string") {
    return {
      meetsRequirements: false,
      message: "Cannot verify admission requirements: Academic record not found",
    };
  }

  const academicRecord = student.academicRecord;

  // Create a dummy semester for evaluation (admission requirements don't check co-requisites)
  const dummySemester = {
    _id: "dummy",
    semester: 0,
    termGpa: 0,
    credits: 0,
    courses: [],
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

  // This will never happen because authenicate middleware populates it
  if (typeof student.academicRecord !== "object") {
    return {
      success: false,
      message: "Student academic record is not properly loaded",
    };
  }

  console.log("Student academic record is string:", student.academicRecord);
  // 2. Check if student already has a declaration for this program
  const hasDeclaration = await programRepo.hasExistingDeclaration(student._id, program._id, student.academicRecord._id);

  if (hasDeclaration) {
    return {
      success: false,
      message: `You already have a declaration for ${program.name}`,
    };
  }

  // 3. Get student's academic record
  if (!student.academicRecord) {
    return {
      success: false,
      message: "Student has no academic record",
    };
  }

  // 4. Get existing approved programs and pending declarations
  // Count existing programs of this type
  const result = await decideProgramDecl(type, student);
  if (!result.success) {
    return result;
  }

  // 6. Check CEAS transfer rule
  const approvedPrograms = await programRepo.getApprovedPrograms(student.academicRecord!);
  const needsCEASApproval = requiresCEASApproval(student, program, approvedPrograms);

  // 6.5. Check admission requirements
  // NOTE: Declaration is created even if requirements not met
  // Advisor will review and can approve - just re-check at approval time to see if waived
  const admissionCheck = await checkAdmissionRequirements(program, student);

  // Build message for student
  let studentMessage = "";
  if (!admissionCheck.meetsRequirements) {
    studentMessage = ` ${admissionCheck.message}`;
  }

  // TODO: When advisor approval endpoints are implemented:
  // - Re-run checkAdmissionRequirements() to see if student met requirements
  // - Create audit log with action = DECLARE_PROGRAM
  // - If requirements weren't met, note in audit log that advisor approved despite this
  // - Add program to student's academic record upon full approval

  // 7. Find appropriate advisors
  const programCodeForAdvisor = program.programCode || program.name;
  const departmentAdvisors = await userRepo.findDepartmentAdvisors(programCodeForAdvisor);

  let ceasAdvisors: AcademicAdvisor[] = [];
  if (needsCEASApproval && (type === ProgramType.Major || type === ProgramType.AOI)) {
    ceasAdvisors = await userRepo.findCollegeAdvisors(CollegeType.CEAS);
  }

  // 8. Create approvals map)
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
    student._id,
    program._id,
    program.effectiveTerm,
    approvals,
  );

  // 10. Add declaration to student's academic record
  await programRepo.addDeclarationToAcademicRecord(student.academicRecord, declaration._id);

  // 11. Assign declaration to all relevant advisors
  const allAdvisorIds = [
    ...departmentAdvisors.map((a: AcademicAdvisor) => a._id),
    ...ceasAdvisors.map((a: AcademicAdvisor) => a._id),
  ];

  console.log(`[DEBUG] Assigning declaration ${declaration._id} to advisors:`, allAdvisorIds);
  console.log(
    `[DEBUG] Department advisors for ${programCodeForAdvisor}:`,
    departmentAdvisors.map((a) => ({ id: a._id, name: a.name, email: a.email })),
  );

  await userRepo.assignDeclarationToAdvisors(declaration._id, allAdvisorIds);

  // 12. Return success with declaration details
  const decApprovals: Record<string, boolean> = Object.fromEntries(declaration.approvals);
  return {
    success: true,
    message: `Program declaration for ${program.name} submitted successfully. Awaiting approval from: ${requiredApprovals.join(", ")}.${studentMessage}`,
    declaration: {
      _id: declaration._id.toString(),
      program: {
        _id: program._id,
        name: program.name,
        programCode: program.programCode,
        effectiveTerm: program.effectiveTerm,
        type: program.type,
        college: program.college,
      },
      approvals: decApprovals,
      effectiveTerm: program.effectiveTerm,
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
  const approvedPrograms = await programRepo.getApprovedPrograms(student.academicRecord!);
  const pendingDeclarations = await programRepo.getProgramDeclarations(student._id);

  const approvedMajors = approvedPrograms.filter((p) => p.type === ProgramType.Major);
  const pendingMajors = pendingDeclarations.filter(
    (p) => p.program.type === ProgramType.Major && p.status === RequestStatus.Pending,
  );

  return approvedMajors.length + pendingMajors.length;
}

async function countMinors(student: Student) {
  const approvedPrograms = await programRepo.getApprovedPrograms(student.academicRecord!);
  const pendingDeclarations = await programRepo.getProgramDeclarations(student._id);

  const approvedMajors = approvedPrograms.filter((p) => p.type === ProgramType.Minor);
  const pendingMajors = pendingDeclarations.filter(
    (p) => p.program.type === ProgramType.Minor && p.status === RequestStatus.Pending,
  );

  return approvedMajors.length + pendingMajors.length;
}

/**
 * Drop (remove) a program from a student's academic record
 * Creates an audit log entry documenting the removal
 */
export async function dropProgram(student: Student, programId: string, reason?: string): Promise<DropProgramResult> {
  // 1. Verify student has an academic record
  if (!student.academicRecord) {
    return {
      success: false,
      message: "Student has no academic record",
    };
  }

  // 2. Find the program in student's academic record
  const program = await programRepo.findProgramInAcademicRecord(student.academicRecord, programId);

  if (!program) {
    return {
      success: false,
      message: "Program not found in your declared programs",
    };
  }

  // 3. Remove the program from academic record
  await programRepo.removeProgramFromAcademicRecord(student.academicRecord, programId);

  // 4. Create audit log entry
  await addLogEntry(student, {
    action: LogAction.REMOVE_PROGRAM,
    note: reason || `Student dropped ${program.type.toLowerCase()}: ${program.name}`,
    performingUser: student._id,
    student: student._id,
    target: {
      programId: program._id,
      programName: program.name,
      programType: program.type,
    },
  });

  return {
    success: true,
    message: `Successfully dropped ${program.type.toLowerCase()}: ${program.name}`,
  };
}

/**
 * Cancel a pending program declaration
 * Removes the declaration from student's record and all assigned advisors
 */
export async function cancelPendingDeclaration(
  student: Student,
  declarationId: string,
): Promise<{ success: boolean; message: string }> {
  // 1. Verify student has an academic record
  if (!student.academicRecord) {
    return {
      success: false,
      message: "Student has no academic record",
    };
  }

  // 2. Verify the declaration exists and belongs to this student
  const declarations = await programRepo.getProgramDeclarations(student._id);
  const declaration = declarations.find((d) => d._id.toString() === declarationId);

  if (!declaration) {
    return {
      success: false,
      message: "Declaration not found or does not belong to you",
    };
  }

  // 3. Verify the declaration is still pending (not yet approved)
  if (declaration.status !== RequestStatus.Pending) {
    return {
      success: false,
      message: "Cannot cancel an approved declaration. Use the drop program feature instead.",
    };
  }

  const program = typeof declaration.program === "string" ? null : declaration.program;
  const programName = program?.name || "Unknown Program";
  const programType = program?.type || "program";

  // 4. Cancel the declaration (removes from DB, student record, and advisor arrays)
  await programRepo.cancelPendingDeclaration(declarationId);

  // 5. Create audit log entry
  await addLogEntry(student, {
    action: LogAction.REMOVE_PROGRAM,
    note: `Student canceled pending ${programType.toLowerCase()} declaration: ${programName}`,
    performingUser: student._id,
    student: student._id,
    target: {
      declarationId,
      programName,
      programType,
    },
  });

  return {
    success: true,
    message: `Successfully canceled pending ${programType.toLowerCase()} declaration: ${programName}`,
  };
}
