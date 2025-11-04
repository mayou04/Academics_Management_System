import * as userRepo from "@/users/user.repository";
import type { AcademicAdvisor, Program, ProgramDeclarationRequest, Student } from "@app-types";
import { CollegeType, ProgramType } from "@app-types/enums";
import * as programRepo from "./programs.repository";
import type { DeclareProgramBody } from "./programs.route";
interface DeclareProgramRequest extends DeclareProgramBody {
  type: ProgramType;
}

interface DeclarationResult {
  success: boolean;
  message: string;
  declaration?: ProgramDeclarationRequest;
  requiresApprovals?: string[];
}

/**
 * Check if declaring this CEAS program requires CEAS advisor approval
 * (student transferring into CEAS for the first time)
 */
function requiresCEASApproval(newProgram: Program, existingPrograms: Program[]): boolean {
  const isNewProgramCEAS = newProgram.college === CollegeType.CEAS;
  if (!isNewProgramCEAS) {
    return false;
  }
  const hasExistingCEAS = existingPrograms.some((p) => p.college === CollegeType.CEAS);

  // Requires CEAS advisor if declaring CEAS without existing CEAS program
  return isNewProgramCEAS && !hasExistingCEAS;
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

  // 2. Check if student already has a declaration for this program
  const hasDeclaration = await programRepo.hasExistingDeclaration(student._id, program._id);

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
  const needsCEASApproval = requiresCEASApproval(program, approvedPrograms);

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

  await userRepo.assignDeclarationToAdvisors(declaration._id, allAdvisorIds);

  // 12. Return success with declaration details
  const decApprovals: Record<string, boolean> = Object.fromEntries(declaration.approvals);
  return {
    success: true,
    message: `Program declaration for ${program.name} submitted successfully. Awaiting approval from: ${requiredApprovals.join(", ")}`,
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
      createdAt: declaration.createdAt,
    },
    requiresApprovals: requiredApprovals,
  };
}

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
  const pendingMajors = pendingDeclarations.filter((p) => p.program.type === ProgramType.Major);

  return approvedMajors.length + pendingMajors.length;
}

async function countMinors(student: Student) {
  const approvedPrograms = await programRepo.getApprovedPrograms(student.academicRecord!);
  const pendingDeclarations = await programRepo.getProgramDeclarations(student._id);

  const approvedMajors = approvedPrograms.filter((p) => p.type === ProgramType.Minor);
  const pendingMajors = pendingDeclarations.filter((p) => p.program.type === ProgramType.Minor);

  return approvedMajors.length + pendingMajors.length;
}
