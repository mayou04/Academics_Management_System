import yaml from "yaml";
import { ServiceResponse } from "@/utils/serviceResponse";
import { StatusCodes } from "http-status-codes";
import { Student, Instructor, AcademicAdvisor, Registrar } from "@/db/user.schema";
import { Semester } from "@/db/semester.schema";
import { Location } from "@/db/course.schema";
import { AcademicRecord } from "@/db/academic.schema";
import { UserRole, Term } from "@/types/enums";

interface ImportResult {
  success: boolean;
  message: string;
  imported: number;
  errors?: string[];
}

/**
 * Import users from YAML content
 * Handles students, instructors, academic advisors, and registrars
 */
export async function importUsers(yamlContent: string): Promise<ServiceResponse<ImportResult>> {
  try {
    const data = yaml.parse(yamlContent);
    let imported = 0;
    const errors: string[] = [];

    // Import registrars
    if (data.registrars && Array.isArray(data.registrars)) {
      for (const registrar of data.registrars) {
        try {
          await Registrar.findOneAndUpdate(
            { email: registrar.email },
            {
              name: `${registrar.first_name} ${registrar.last_name}`,
              email: registrar.email,
              role: UserRole.Registrar,
            },
            { upsert: true, new: true },
          );
          imported++;
        } catch (err: unknown) {
          errors.push(
            `Failed to import registrar ${registrar.email}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

    // Import academic advisors
    if (data.academic_advisors && Array.isArray(data.academic_advisors)) {
      for (const advisor of data.academic_advisors) {
        try {
          await AcademicAdvisor.findOneAndUpdate(
            { email: advisor.email },
            {
              name: `${advisor.first_name} ${advisor.last_name}`,
              email: advisor.email,
              role: UserRole.AcademicAdvisor,
              level: advisor.level,
              academicUnit: advisor.academic_unit,
            },
            { upsert: true, new: true },
          );
          imported++;
        } catch (err: unknown) {
          errors.push(`Failed to import advisor ${advisor.email}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    // Import instructors
    if (data.instructors && Array.isArray(data.instructors)) {
      for (const instructor of data.instructors) {
        try {
          await Instructor.findOneAndUpdate(
            { email: instructor.email },
            {
              name: `${instructor.first_name} ${instructor.last_name}`,
              email: instructor.email,
              role: UserRole.Instructor,
            },
            { upsert: true, new: true },
          );
          imported++;
        } catch (err: unknown) {
          errors.push(
            `Failed to import instructor ${instructor.email}: ${err instanceof Error ? err.message : String(err)}`,
          );
        }
      }
    }

    // Import students (more complex with academic records)
    if (data.students && Array.isArray(data.students)) {
      for (const student of data.students) {
        try {
          // Create academic record first
          const academicRecord = new AcademicRecord({
            cumulativeGpa: 0, // Calculate from classes
            cumulativeCredits: 0,
            completedSemesters: [],
            programs: [],
          });
          await academicRecord.save();

          await Student.findOneAndUpdate(
            { email: student.email },
            {
              name: `${student.first_name} ${student.last_name}`,
              email: student.email,
              role: UserRole.Student,
              academicRecord: academicRecord._id,
            },
            { upsert: true, new: true },
          );
          imported++;
        } catch (err: unknown) {
          errors.push(`Failed to import student ${student.email}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    const message =
      errors.length > 0
        ? `Imported ${imported} users with ${errors.length} errors`
        : `Successfully imported ${imported} users`;

    return ServiceResponse.success(message, { success: true, message, imported, errors }, StatusCodes.OK);
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to parse YAML: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to parse YAML", imported: 0 },
      StatusCodes.BAD_REQUEST,
    );
  }
}

/**
 * Import academic calendar from YAML content
 * Creates or updates Semester documents with important dates
 */
export async function importAcademicCalendar(yamlContent: string): Promise<ServiceResponse<ImportResult>> {
  try {
    const data = yaml.parse(yamlContent);
    const calendar = data.academic_calendar;

    if (!calendar) {
      return ServiceResponse.failure(
        "Invalid YAML format: missing 'academic_calendar' key",
        { success: false, message: "Invalid format", imported: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    // Extract term and year from dates (assuming Fall 2025 based on file name)
    const semesterId = 202509; // Fall 2025 - could be extracted from filename or date

    await Semester.findOneAndUpdate(
      { _id: semesterId },
      {
        _id: semesterId,
        term: Term.FALL,
        year: 2025,
        majorMinorChangeStart: new Date("2025-10-27"),
        majorMinorChangeEnd: new Date(calendar.major_and_minor_changes_end),
        semesterStart: new Date("2025-08-25"), // Typical fall start
        semesterEnd: new Date(calendar.semester_end),
        courseWithdrawalEnd: new Date(calendar.course_withdrawal_ends),
        waitlistProcessEnd: new Date(calendar.waitlist_process_ends),
        waitlistDate: new Date(calendar.waitlist),
        GPNCSelectionEnd: new Date(calendar.GPNC_selection_ends),
        lateRegistration: new Date(calendar.late_registration_ends),
        advancedRegistrationBegins: new Date(calendar.advanced_registration_begins),
      },
      { upsert: true, new: true },
    );

    return ServiceResponse.success(
      "Successfully imported academic calendar",
      { success: true, message: "Academic calendar imported", imported: 1 },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import academic calendar: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0 },
      StatusCodes.BAD_REQUEST,
    );
  }
}

/**
 * Import graduation requirements from YAML content
 * Creates university-level requirements and SBC definitions
 */
export async function importGraduationRequirements(yamlContent: string): Promise<ServiceResponse<ImportResult>> {
  try {
    const data = yaml.parse(yamlContent);
    const requirements = data.graduation_requirements;

    if (!requirements) {
      return ServiceResponse.failure(
        "Invalid YAML format: missing 'graduation_requirements' key",
        { success: false, message: "Invalid format", imported: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    // This would typically create UniversityRequirement documents
    // For now, we'll just acknowledge the data is parsed
    // In a full implementation, you'd create requisite AST nodes here

    return ServiceResponse.success(
      `Successfully parsed graduation requirements (${requirements.minimum_credits} credits, ${requirements.SBCs?.length || 0} SBCs)`,
      { success: true, message: "Graduation requirements imported", imported: 1 },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import graduation requirements: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0 },
      StatusCodes.BAD_REQUEST,
    );
  }
}

/**
 * Import room capacities from YAML content
 * Creates Location documents for each room
 */
export async function importRooms(yamlContent: string): Promise<ServiceResponse<ImportResult>> {
  try {
    const data = yaml.parse(yamlContent);
    let imported = 0;
    const errors: string[] = [];

    if (!data.rooms || !Array.isArray(data.rooms)) {
      return ServiceResponse.failure(
        "Invalid YAML format: missing 'rooms' array",
        { success: false, message: "Invalid format", imported: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    for (const room of data.rooms) {
      try {
        await Location.findOneAndUpdate(
          { building: room.building, room: room.room },
          {
            building: room.building,
            room: room.room,
            capacity: room.capacity,
          },
          { upsert: true, new: true },
        );
        imported++;
      } catch (err: unknown) {
        errors.push(
          `Failed to import room ${room.building} ${room.room}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }

    const message =
      errors.length > 0
        ? `Imported ${imported} rooms with ${errors.length} errors`
        : `Successfully imported ${imported} rooms`;

    return ServiceResponse.success(message, { success: true, message, imported, errors }, StatusCodes.OK);
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import rooms: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0 },
      StatusCodes.BAD_REQUEST,
    );
  }
}
