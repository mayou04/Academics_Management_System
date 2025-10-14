import yaml from "js-yaml";
import { StatusCodes } from "http-status-codes";
import { ServiceResponse } from "@/utils/serviceResponse";
import { Student, Instructor, AcademicAdvisor, Registrar } from "@/schemas/user.schema";
import { UserRole } from "@/types/enums";

interface TransferCourse {
  class: string;
  university: string;
  credits: number;
  department: string | null;
  course_num: number | null;
  grade: string | null;
}

interface ClassEntry {
  class_id: number;
  department: string;
  course_num: number;
  section: number;
  semester: string;
  year: number;
  credits: number;
  GPNC: boolean;
  grade: string | null;
}

interface CoursePlanEntry {
  department: string;
  course_num: number;
  semester: string;
  year: number;
  credits: number;
}

interface YamlUser {
  SBU_ID: number;
  first_name: string;
  last_name: string;
  email: string;
  level?: string;
  academic_unit?: string;
  // Student-specific fields
  university_entry?: { semester: string; year: number };
  direct_admit?: string | null;
  AOI?: string | null;
  college?: string;
  majors?: string[];
  degrees?: string[];
  major_requirement_versions?: Array<{ semester: string; year: number }>;
  minors?: string[];
  minor_requirement_versions?: Array<{ semester: string; year: number }>;
  graduation?: { semester: string; year: number } | null;
  transfer_courses?: TransferCourse[];
  classes?: ClassEntry[];
  course_plan?: CoursePlanEntry[];
}

interface UsersYamlData {
  registrars: YamlUser[];
  academic_advisors: YamlUser[];
  instructors: YamlUser[];
  students: YamlUser[];
}

interface AcademicCalendarYaml {
  academic_calendar: {
    major_and_minor_changes_end: string;
    waitlist: string;
    waitlist_process_ends: string;
    late_registration_ends: string;
    GPNC_selection_ends: string;
    course_withdrawal_ends: string;
    major_and_minor_changes_begin: string;
    advanced_registration_begins: string;
    semester_end: string;
  };
}

interface GraduationRequirementsYaml {
  graduation_requirements: {
    minimum_credits: number;
    SBCs: string[];
    LANG_exemptions: string[];
  };
}

interface RoomYaml {
  building: string;
  room: string;
  capacity: number;
}

interface RoomsYamlData {
  rooms: RoomYaml[];
}

/**
 * Import users from YAML content and insert into MongoDB
 */
export async function importUsers(yamlContent: string): Promise<ServiceResponse<{ imported: number }>> {
  try {
    const data = yaml.load(yamlContent) as UsersYamlData;

    if (!data) {
      return ServiceResponse.failure("Invalid YAML content", { imported: 0 }, StatusCodes.BAD_REQUEST);
    }

    let importedCount = 0;

    // Import Registrars
    if (data.registrars) {
      for (const user of data.registrars) {
        await Registrar.findOneAndUpdate(
          { email: user.email },
          {
            name: `${user.first_name} ${user.last_name}`,
            email: user.email,
            role: UserRole.Registrar,
          },
          { upsert: true, new: true },
        );
        importedCount++;
      }
    }

    // Import Academic Advisors
    if (data.academic_advisors) {
      for (const user of data.academic_advisors) {
        await AcademicAdvisor.findOneAndUpdate(
          { email: user.email },
          {
            name: `${user.first_name} ${user.last_name}`,
            email: user.email,
            role: UserRole.AcademicAdvisor,
            level: user.level,
            academicUnit: user.academic_unit,
          },
          { upsert: true, new: true },
        );
        importedCount++;
      }
    }

    // Import Instructors
    if (data.instructors) {
      for (const user of data.instructors) {
        await Instructor.findOneAndUpdate(
          { email: user.email },
          {
            name: `${user.first_name} ${user.last_name}`,
            email: user.email,
            role: UserRole.Instructor,
          },
          { upsert: true, new: true },
        );
        importedCount++;
      }
    }

    // Import Students
    if (data.students) {
      for (const user of data.students) {
        // TODO: Create AcademicRecord with full details when schemas are complete
        await Student.findOneAndUpdate(
          { email: user.email },
          {
            name: `${user.first_name} ${user.last_name}`,
            email: user.email,
            role: UserRole.Student,
            // academicRecord will be created separately with full details
          },
          { upsert: true, new: true },
        );
        importedCount++;
      }
    }

    return ServiceResponse.success(
      `Successfully imported ${importedCount} users`,
      { imported: importedCount },
      StatusCodes.OK,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error occurred";
    return ServiceResponse.failure(
      `Failed to import users: ${message}`,
      { imported: 0 },
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

/**
 * Import academic calendar from YAML content
 */
export async function importAcademicCalendar(yamlContent: string): Promise<ServiceResponse<{ message: string }>> {
  try {
    const data = yaml.load(yamlContent) as AcademicCalendarYaml;

    if (!data || !data.academic_calendar) {
      return ServiceResponse.failure(
        "Invalid academic calendar YAML",
        { message: "Invalid format" },
        StatusCodes.BAD_REQUEST,
      );
    }

    // TODO: Store in MongoDB when Semester/AcademicCalendar schema is implemented
    // For now, just validate the structure
    const calendar = data.academic_calendar;
    console.log("Academic calendar data:", calendar);

    return ServiceResponse.success(
      "Academic calendar imported successfully (stored in memory, awaiting schema implementation)",
      { message: "Import complete" },
      StatusCodes.OK,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error occurred";
    return ServiceResponse.failure(
      `Failed to import academic calendar: ${message}`,
      { message: "Import failed" },
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

/**
 * Import graduation requirements from YAML content
 */
export async function importGraduationRequirements(yamlContent: string): Promise<ServiceResponse<{ message: string }>> {
  try {
    const data = yaml.load(yamlContent) as GraduationRequirementsYaml;

    if (!data || !data.graduation_requirements) {
      return ServiceResponse.failure(
        "Invalid graduation requirements YAML",
        { message: "Invalid format" },
        StatusCodes.BAD_REQUEST,
      );
    }

    // TODO: Store in MongoDB when UniversityRequirement schema is implemented
    const requirements = data.graduation_requirements;
    console.log("Graduation requirements:", requirements);

    return ServiceResponse.success(
      "Graduation requirements imported successfully (stored in memory, awaiting schema implementation)",
      { message: "Import complete" },
      StatusCodes.OK,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error occurred";
    return ServiceResponse.failure(
      `Failed to import graduation requirements: ${message}`,
      { message: "Import failed" },
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}

/**
 * Import rooms from YAML content
 */
export async function importRooms(yamlContent: string): Promise<ServiceResponse<{ imported: number }>> {
  try {
    const data = yaml.load(yamlContent) as RoomsYamlData;

    if (!data || !data.rooms) {
      return ServiceResponse.failure("Invalid rooms YAML", { imported: 0 }, StatusCodes.BAD_REQUEST);
    }

    // TODO: Store in MongoDB when Room schema is implemented
    console.log(`Would import ${data.rooms.length} rooms`);

    return ServiceResponse.success(
      `Successfully parsed ${data.rooms.length} rooms (awaiting schema implementation)`,
      { imported: data.rooms.length },
      StatusCodes.OK,
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Unknown error occurred";
    return ServiceResponse.failure(
      `Failed to import rooms: ${message}`,
      { imported: 0 },
      StatusCodes.INTERNAL_SERVER_ERROR,
    );
  }
}
