import yaml from "yaml";
import { ServiceResponse } from "@/utils/serviceResponse";
import { StatusCodes } from "http-status-codes";
import { StudentModel, InstructorModel, AcademicAdvisorModel, RegistrarModel } from "@/db/user.schema";
import { SemesterModel } from "@/db/semester.schema";
import { LocationModel } from "@/db/course.schema";
import {
  AcademicRecordModel,
  StudentSemesterModel,
  StudentSemesterEntryModel,
  AccountHoldModel,
  WaiverModel,
  ProgramModel,
} from "@/db/academic.schema";
import { UserRole, Term, ProgramType } from "@app-types/enums";
import { Types } from "mongoose";
import { parsePrerequisiteWithNotes } from "@/parser/course-parser/requisite.service";

interface ImportResult {
  success: boolean;
  message: string;
  imported: number;
  skipped: number;
  errors?: string[];
  warnings?: string[];
}

/**
 * Import users from YAML content
 * Handles students, instructors, academic advisors, and registrars
 * Checks for existing users by SBU_ID and warns/skips duplicates
 */
export async function importUsers(yamlContent: string): Promise<ServiceResponse<ImportResult>> {
  try {
    const data = yaml.parse(yamlContent);
    let imported = 0;
    let skipped = 0;
    const errors: string[] = [];
    const warnings: string[] = [];

    // Import registrars
    if (data.registrars && Array.isArray(data.registrars)) {
      for (const registrar of data.registrars) {
        try {
          // Check if user already exists by SBU_ID
          const existing = await RegistrarModel.findOne({ SBU_ID: registrar.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${registrar.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          await RegistrarModel.create({
            SBU_ID: registrar.SBU_ID,
            name: `${registrar.first_name} ${registrar.last_name}`,
            email: registrar.email,
            role: UserRole.Registrar,
          });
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
          // Check if user already exists by SBU_ID
          const existing = await AcademicAdvisorModel.findOne({ SBU_ID: advisor.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${advisor.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          await AcademicAdvisorModel.create({
            SBU_ID: advisor.SBU_ID,
            name: `${advisor.first_name} ${advisor.last_name}`,
            email: advisor.email,
            role: UserRole.AcademicAdvisor,
            level: advisor.level,
            academicUnit: advisor.academic_unit,
          });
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
          // Check if user already exists by SBU_ID
          const existing = await InstructorModel.findOne({ SBU_ID: instructor.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${instructor.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          await InstructorModel.create({
            SBU_ID: instructor.SBU_ID,
            name: `${instructor.first_name} ${instructor.last_name}`,
            email: instructor.email,
            picture: "https://via.placeholder.com/150?text=No+Picture", // Placeholder for YAML-imported instructors
            role: UserRole.Instructor,
          });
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
          // Check if user already exists by SBU_ID
          const existing = await StudentModel.findOne({ SBU_ID: student.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${student.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          // Calculate GPA and credits from classes
          const completedClasses =
            student.classes?.filter((c: { grade: string | null }) => c.grade && c.grade !== null) || [];
          const gradePoints: Record<string, number> = {
            A: 4.0,
            "A-": 3.67,
            "B+": 3.33,
            B: 3.0,
            "B-": 2.67,
            "C+": 2.33,
            C: 2.0,
            "C-": 1.67,
            "D+": 1.33,
            D: 1.0,
            F: 0.0,
            P: 0.0, // Pass doesn't count toward GPA
          };

          let totalCredits = 0;
          let totalGradePoints = 0;
          let gpaCourseCount = 0;

          for (const cls of completedClasses) {
            if (cls.grade === "P" || cls.GPNC) {
              // Pass/No Credit courses don't affect GPA
              totalCredits += cls.credits || 0;
            } else if (gradePoints[cls.grade] !== undefined) {
              const credits = cls.credits || 0;
              totalCredits += credits;
              totalGradePoints += gradePoints[cls.grade] * credits;
              gpaCourseCount++;
            }
          }

          // Add transfer credits
          if (student.transfer_courses && Array.isArray(student.transfer_courses)) {
            for (const transfer of student.transfer_courses) {
              totalCredits += transfer.credits || 0;
              // Transfer courses typically don't affect GPA at the new institution
            }
          }

          const cumulativeGpa = gpaCourseCount > 0 ? totalGradePoints / totalCredits : 0.0;

          // --- Create StudentSemester documents grouped by term ---
          const semesterMap = new Map<
            number,
            Array<{
              department: string;
              course_number: number;
              grade: string | null;
              credits: number;
              GPNC?: boolean;
            }>
          >();

          // Helper function to convert semester name + year to semester ID
          const getSemesterId = (semester: string, year: number): number => {
            let semesterCode = "09"; // Default to Fall
            if (semester === "Spring") semesterCode = "01";
            else if (semester === "Summer" || semester === "SummerI") semesterCode = "05";
            else if (semester === "SummerII") semesterCode = "06";
            // else Fall = 09
            return parseInt(`${year}${semesterCode}`);
          };

          // Group classes by semester
          if (student.classes && Array.isArray(student.classes)) {
            for (const cls of student.classes) {
              const semesterId = getSemesterId(cls.semester, cls.year);
              if (!semesterMap.has(semesterId)) {
                semesterMap.set(semesterId, []);
              }
              semesterMap.get(semesterId)!.push(cls);
            }
          }

          // Create StudentSemester documents for each term, and track cumulative credits/GPA as of each term
          const studentSemesterIds: Types.ObjectId[] = [];
          let runningCredits = 0;
          let runningGradePoints = 0;
          let runningGpaCourseCount = 0;
          for (const [semesterId, classes] of semesterMap.entries()) {
            // Calculate term GPA and credits
            let termCredits = 0;
            let termGradePoints = 0;
            let termGpaCourseCount = 0;

            const courseEntryIds: Types.ObjectId[] = [];

            for (const cls of classes) {
              // Create StudentSemesterEntry for each course
              const entry = new StudentSemesterEntryModel({
                // don't set courseSection when we don't have a matching CourseSection object.
                // Previously this used the number 0 which caused Mongoose to try casting to ObjectId and fail.
                status: cls.grade ? "COMPLETED" : "ENROLLED",
                gradeSymbol: cls.grade || undefined,
                workload: cls.credits,
              });
              await entry.save();
              courseEntryIds.push(entry._id);

              // Calculate term GPA
              if (cls.grade && cls.grade !== "P" && !cls.GPNC) {
                const grade = cls.grade;
                if (gradePoints[grade] !== undefined) {
                  const credits = cls.credits || 0;
                  termCredits += credits;
                  termGradePoints += gradePoints[grade] * credits;
                  termGpaCourseCount++;
                }
              } else if (cls.grade === "P" || cls.GPNC) {
                termCredits += cls.credits || 0;
              }
            }

            // Update running totals for cumulative GPA/credits as of this term
            runningCredits += termCredits;
            runningGradePoints += termGradePoints;
            runningGpaCourseCount += termGpaCourseCount;
            const termGpa = termGpaCourseCount > 0 ? termGradePoints / termCredits : 0.0;
            const cumulativeGpa = runningGpaCourseCount > 0 ? runningGradePoints / runningCredits : 0.0;

            // Create StudentSemester document
            const studentSemester = new StudentSemesterModel({
              termGpa: parseFloat(termGpa.toFixed(2)),
              credits: termCredits,
              courses: courseEntryIds,
              semester: semesterId,
              cumulativeGpa: parseFloat(cumulativeGpa.toFixed(2)),
              cumulativeCredits: runningCredits,
            });
            await studentSemester.save();
            studentSemesterIds.push(studentSemester._id);
          }

          // --- Create AccountHold documents ---
          const accountHoldIds: Types.ObjectId[] = [];
          if (student.account_holds && Array.isArray(student.account_holds)) {
            for (const hold of student.account_holds) {
              // For imported holds, we'll use a system user or the first registrar
              const systemUser = await RegistrarModel.findOne();
              if (systemUser) {
                // Map YAML hold types to enum values (use the enum VALUE strings, not keys)
                let holdType = "Academic Advising Hold"; // Default
                if (hold.type) {
                  const typeStr = hold.type.toLowerCase();
                  if (typeStr.includes("financial") || typeStr === "financial") {
                    holdType = "Financial Hold";
                  } else if (typeStr.includes("advis") || typeStr === "academic_advising") {
                    holdType = "Academic Advising Hold";
                  }
                }

                const accountHold = new AccountHoldModel({
                  description: hold.description,
                  placedByUser: systemUser._id,
                  placedAt: hold.placed_at ? new Date(hold.placed_at) : new Date(),
                  department: hold.department,
                  type: holdType,
                });
                await accountHold.save();
                accountHoldIds.push(accountHold._id);
              }
            }
          }

          // --- Create Waiver documents for time conflicts ---
          const waiverIds: Types.ObjectId[] = [];
          if (student.waived_time_conflicts && Array.isArray(student.waived_time_conflicts)) {
            for (const waiver of student.waived_time_conflicts) {
              const systemUser = await RegistrarModel.findOne();
              if (systemUser) {
                // Build description from reason or generate from courses
                const description =
                  waiver.reason ||
                  waiver.description ||
                  `Time conflict waiver for ${waiver.course1} and ${waiver.course2}`;

                // Build courses array from course1/course2 or use courses field
                const courses = waiver.courses || [waiver.course1, waiver.course2].filter(Boolean);

                const waiverDoc = new WaiverModel({
                  type: "TIMECONFLICT", // Use enum value without underscore
                  description: description,
                  grantedByUser: systemUser._id,
                  grantedAt:
                    waiver.approved_at || waiver.granted_at
                      ? new Date(waiver.approved_at || waiver.granted_at)
                      : new Date(),
                  target: courses, // Store course list
                });
                await waiverDoc.save();
                waiverIds.push(waiverDoc._id);
              }
            }
          }

          // --- Link to existing Program documents ---
          const programIds: Types.ObjectId[] = [];
          const plannedProgramIds: Types.ObjectId[] = [];

          // Helper to find program by code or name
          async function findProgramByCodeOrName(codeOrName: string, type: string) {
            return await ProgramModel.findOne({
              $or: [{ name: { $regex: codeOrName, $options: "i" } }, { code: { $regex: codeOrName, $options: "i" } }],
              type,
            });
          }

          // Handle declared majors (array of codes or objects)
          if (student.majors && Array.isArray(student.majors)) {
            for (const major of student.majors) {
              const code = typeof major === "string" ? major : major.code || major.name;
              if (code) {
                const program = await findProgramByCodeOrName(code, "MAJOR");
                if (program) programIds.push(program._id);
              }
            }
          }
          // Handle declared minors
          if (student.minors && Array.isArray(student.minors)) {
            for (const minor of student.minors) {
              const code = typeof minor === "string" ? minor : minor.code || minor.name;
              if (code) {
                const program = await findProgramByCodeOrName(code, "MINOR");
                if (program) programIds.push(program._id);
              }
            }
          }
          // Handle planned majors
          if (student.planned_majors && Array.isArray(student.planned_majors)) {
            for (const major of student.planned_majors) {
              const code = typeof major === "string" ? major : major.code || major.name;
              if (code) {
                const program = await findProgramByCodeOrName(code, "MAJOR");
                if (program) plannedProgramIds.push(program._id);
              }
            }
          }
          // Handle planned minors
          if (student.planned_minors && Array.isArray(student.planned_minors)) {
            for (const minor of student.planned_minors) {
              const code = typeof minor === "string" ? minor : minor.code || minor.name;
              if (code) {
                const program = await findProgramByCodeOrName(code, "MINOR");
                if (program) plannedProgramIds.push(program._id);
              }
            }
          }

          // --- Create academic record with all populated data ---
          // Calculate standing if not provided
          let standing = student.standing;
          if (!standing) {
            // Use cumulative credits to determine standing (U1: <24, U2: 24-56, U3: 57-84, U4: 85+)
            if (runningCredits < 24) standing = "U1";
            else if (runningCredits < 57) standing = "U2";
            else if (runningCredits < 85) standing = "U3";
            else standing = "U4";
          }

          // Create academic record with all mapped fields
          const academicRecord = new AcademicRecordModel({
            cumulativeGpa: parseFloat(cumulativeGpa.toFixed(2)),
            cumulativeCredits: totalCredits,
            completedSemesters: studentSemesterIds,
            programs: programIds,
            standing,
            graduationTerm: student.graduation || undefined,
            accountHolds: accountHoldIds,
            waivedTimeConflicts: waiverIds,
            declaredMajors: student.majors || [],
            declaredMinors: student.minors || [],
            plannedMajors: student.planned_majors || [],
            plannedMinors: student.planned_minors || [],
            degrees: student.degrees || [],
            majorRequirementVersions: student.major_requirement_versions || [],
            minorRequirementVersions: student.minor_requirement_versions || [],
            plannedMajorRequirementVersions: student.planned_major_requirement_versions || [],
            plannedMinorRequirementVersions: student.planned_minor_requirement_versions || [],
          });
          await academicRecord.save();

          // Create the student user
          await StudentModel.create({
            SBU_ID: student.SBU_ID,
            name: `${student.first_name} ${student.last_name}`,
            email: student.email,
            picture: "https://via.placeholder.com/150?text=No+Picture", // Placeholder for YAML-imported students
            role: UserRole.Student,
            academicRecord: academicRecord._id,
            AOI: student.AOI,
            directAdmit: student.direct_admit,
            college: student.college,
            degrees: student.degrees || [],
          });
          imported++;
        } catch (err: unknown) {
          errors.push(`Failed to import student ${student.email}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    const message =
      errors.length > 0 || warnings.length > 0
        ? `Imported ${imported} users with ${warnings.length} warnings and ${errors.length} errors`
        : `Successfully imported ${imported} users`;

    return ServiceResponse.success(
      message,
      { success: true, message, imported, skipped, warnings, errors },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to parse YAML: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to parse YAML", imported: 0, skipped: 0 },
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
        { success: false, message: "Invalid format", imported: 0, skipped: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    // Extract term and year from dates (assuming Fall 2025 based on file name)
    const semesterId = 202509; // Fall 2025 - could be extracted from filename or date

    await SemesterModel.findOneAndUpdate(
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
      { success: true, message: "Academic calendar imported", imported: 1, skipped: 0 },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import academic calendar: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0, skipped: 0 },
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
        { success: false, message: "Invalid format", imported: 0, skipped: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    // This would typically create UniversityRequirement documents
    // For now, we'll just acknowledge the data is parsed
    // In a full implementation, you'd create requisite AST nodes here

    // TODO: Actually implement the degree requirement storage logic
    // Will either use the same or create a brand new function for parsing the tree nodes, probably the same though
    // Save it to the database, and we will fetch using the degree shorthand codes like "CSE", "AMS", etc.

    for (const degree of requirements) {
      const progType: ProgramType = degree.type;
      const admissionReq = degree.admission;
      const degreeReq = degree.degree;

      const admissionRequisite = parsePrerequisiteWithNotes(admissionReq);
      // gonna have to modify parsePrerequisiteWithNotes to not return descriptions

      const degreeRequisite = parsePrerequisiteWithNotes(degreeReq);

      const createdDegreeReq = new ProgramModel({
        name: degree.name,
        type: degree.type,
        admissionRequisite: admissionRequisite,
        degreeRequisite,
        effectiveTerm: degree.version.term,
        excludedMajors: degree.excluded_majors || [],
        excludedMinors: degree.excluded_minors || [],
      });
      await createdDegreeReq.save();
    }

    return ServiceResponse.success(
      `Successfully parsed graduation requirements (${requirements.minimum_credits} credits, ${requirements.SBCs?.length || 0} SBCs)`,
      { success: true, message: "Graduation requirements imported", imported: 1, skipped: 0 },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import graduation requirements: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0, skipped: 0 },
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
        { success: false, message: "Invalid format", imported: 0, skipped: 0 },
        StatusCodes.BAD_REQUEST,
      );
    }

    for (const room of data.rooms) {
      try {
        await LocationModel.findOneAndUpdate(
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

    return ServiceResponse.success(message, { success: true, message, imported, skipped: 0, errors }, StatusCodes.OK);
  } catch (err: unknown) {
    return ServiceResponse.failure(
      `Failed to import rooms: ${err instanceof Error ? err.message : String(err)}`,
      { success: false, message: "Failed to import", imported: 0, skipped: 0 },
      StatusCodes.BAD_REQUEST,
    );
  }
}
