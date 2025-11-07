import { StatusCodes } from "http-status-codes";
import { Types } from "mongoose";
import yaml from "yaml";
import { CourseModel } from "@/db/course.schema";

import { getGradeBySymbol, isGradeSymbol } from "@shared/grades";
import {
  AcademicRecordModel,
  AccountHoldModel,
  ProgramModel,
  StudentSemesterEntryModel,
  StudentSemesterModel,
  UniversityRequirementModel,
  WaiverModel,
} from "@/db/academic.schema";
import {
  LocationModel,
  SemesterModel,
  AcademicAdvisorModel,
  InstructorModel,
  RegistrarModel,
  StudentModel,
} from "@/db/models";
import { ApiResponse, type Requisite } from "@app-types";
import { ComparisonOps, EnrollmentStatus, ProgramType, Term, UserRole } from "@app-types/enums";

/**
 * Import courses from YAML content
 * Upserts each course using department, number, and term as unique key
 */
export async function importCourses(
  yamlContent: string,
): Promise<{ success: boolean; imported: number; errors: string[] }> {
  try {
    const parsed: unknown = yaml.parse(yamlContent);
    const courses: unknown[] = Array.isArray(parsed) ? parsed : parsed ? [parsed] : [];
    let imported = 0;
    const errors: string[] = [];
    for (const c of courses as Record<string, unknown>[]) {
      try {
        const rawCode = String(c.code || "");
        const norm = rawCode.replace(/\s+/g, "");
        const m = norm.match(/^([A-Z]+)(\d+)$/i);
        const codeStr = String(c.code || "");
        const department = (m && m[1].toUpperCase()) || codeStr.split(" ")[0] || "";
        const number = m ? parseInt(m[2], 10) : parseInt(codeStr.replace(/[^0-9]/g, "")) || 0;
        const credits = parseInt(String(c.credits || "").match(/\d+/)?.[0] || "0", 10);

        // Use sbcs array if present, fallback to c.sbc string
        let sbcs: string[] = [];
        if (Array.isArray(c.sbcs)) {
          sbcs = c.sbcs.map((s: string) => s.trim()).filter(Boolean);
        } else if (c.sbc) {
          sbcs = String(c.sbc)
            .split(/[,+]/)
            .map((s: string) => (s || "").trim())
            .filter(Boolean);
        }

        // Default term to 'Fall 2025' if missing
        const term = c.term ? String(c.term) : "Fall 2025";
        const filter = { department, number, term };
        const update = {
          $set: {
            courseCode: department + number,
            department,
            number,
            credits,
            requisite: {},
            sbcs,
            name: c.title || norm,
            description: c.description || "",
            antirequisites: String(c.antirequisites || ""),
            prerequisites: c.prerequisites || "",
            corequisites: c.corequisites || "",
            advisoryPrerequisites: String(c.advisoryPrerequisites || ""),
            grading: c.grading || "",
            notes: c.notes || "",
            subject: department,
            term,
            preOrCorequisite: String(c.preOrCorequisite || c.preOrCore || ""),
          },
          $setOnInsert: { createdAt: new Date() },
        };

        await CourseModel.findOneAndUpdate(filter, update, {
          upsert: true,
          new: true,
          setDefaultsOnInsert: true,
        });
        imported++;
      } catch (err) {
        errors.push(
          `Failed to persist course ${JSON.stringify(c.code)}: ${err instanceof Error ? err.message : String(err)}`,
        );
      }
    }
    return { success: true, imported, errors };
  } catch (err) {
    return { success: false, imported: 0, errors: [err instanceof Error ? err.message : String(err)] };
  }
}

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
export async function importUsers(yamlContent: string): Promise<ReturnType<typeof ApiResponse.success>> {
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
          // Use findOneAndUpdate with upsert to update existing or create new
          const result = await AcademicAdvisorModel.findOneAndUpdate(
            { SBU_ID: advisor.SBU_ID },
            {
              SBU_ID: advisor.SBU_ID,
              name: `${advisor.first_name} ${advisor.last_name}`,
              email: advisor.email,
              role: UserRole.AcademicAdvisor,
              level: advisor.level,
              academicUnit: advisor.academic_unit,
            },
            { upsert: true, new: true },
          );

          if (result) {
            imported++;
          }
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
        // Helper function to convert semester name + year to semester ID (new format: 1XXY)
        // Format: 1000 + (year % 100) * 10 + termCode
        // Example: Fall 2025 → 1000 + 25*10 + 8 = 1258
        const getSemesterId = (semester: string, year: number): number => {
          let semesterCode = 8; // Default to Fall
          if (/^spring$/i.test(semester)) semesterCode = 5;
          else if (/^summer ?i$/i.test(semester)) semesterCode = 6;
          else if (/^summer ?ii$/i.test(semester)) semesterCode = 7;
          else if (/^winter$/i.test(semester)) semesterCode = 1;
          else if (/^fall$/i.test(semester)) semesterCode = 8;
          const yearLastTwo = year % 100;
          return 1000 + yearLastTwo * 10 + semesterCode;
        };
        // --- Create StudentSemester documents for planned courses ---
        const plannedSemesterMap = new Map<
          number,
          Array<{
            department: string | null;
            course_num: number | null;
            semester: string | null;
            year: number | null;
            credits: number | null;
          }>
        >();
        if (student.course_plan && Array.isArray(student.course_plan)) {
          for (const planned of student.course_plan) {
            const fullPlanned = {
              department: planned.department ?? null,
              course_num: planned.course_num ?? null,
              semester: planned.semester ?? null,
              year: planned.year ?? null,
              credits: planned.credits ?? null,
            };
            // Use same semesterId logic as for completed classes
            const semesterId =
              fullPlanned.semester && fullPlanned.year ? getSemesterId(fullPlanned.semester, fullPlanned.year) : null;
            if (semesterId !== null) {
              if (!plannedSemesterMap.has(semesterId)) {
                plannedSemesterMap.set(semesterId, []);
              }
              plannedSemesterMap.get(semesterId)!.push(fullPlanned);
            }
          }
        }

        // Create StudentSemester documents for planned schedules
        const plannedScheduleIds: Types.ObjectId[] = [];
        for (const [semesterId, plannedCourses] of plannedSemesterMap.entries()) {
          const plannedEntryIds: Types.ObjectId[] = [];
          for (const planned of plannedCourses) {
            const entry = new StudentSemesterEntryModel({
              status: EnrollmentStatus.ENROLLED,
              class_id: null,
              department: planned.department,
              course_num: planned.course_num,
              section: null,
              semester: planned.semester,
              year: planned.year,
              credits: planned.credits,
            });
            await entry.save();
            plannedEntryIds.push(entry._id);
          }
          const plannedSemester = new StudentSemesterModel({
            termGpa: 0,
            credits: plannedCourses.reduce((sum, c) => sum + (c.credits ?? 0), 0),
            courses: plannedEntryIds,
            semester: semesterId,
          });
          await plannedSemester.save();
          plannedScheduleIds.push(plannedSemester._id);
        }
        try {
          // Check if user already exists by SBU_ID
          const existing = await StudentModel.findOne({ SBU_ID: student.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${student.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          // --- Create StudentSemester documents grouped by term ---
          const semesterMap = new Map<
            number,
            Array<{
              class_id: number | null;
              department: string | null;
              course_num: number | null;
              section: string | null;
              semester: string | null;
              year: number | null;
              credits: number | null;
              grade: string | null;
              GPNC?: boolean;
            }>
          >();

          // Helper function to convert semester name + year to semester ID (new format: 1XXY)
          // Format: 1000 + (year % 100) * 10 + termCode
          // Example: Fall 2025 → 1000 + 25*10 + 8 = 1258
          const getSemesterId = (semester: string, year: number): number => {
            let semesterCode = 8; // Default to Fall
            if (/^spring$/i.test(semester)) semesterCode = 5;
            else if (/^summer ?i$/i.test(semester)) semesterCode = 6;
            else if (/^summer ?ii$/i.test(semester)) semesterCode = 7;
            else if (/^winter$/i.test(semester)) semesterCode = 1;
            else if (/^fall$/i.test(semester)) semesterCode = 8;
            const yearLastTwo = year % 100;
            return 1000 + yearLastTwo * 10 + semesterCode;
          };

          // Group classes by semester
          if (student.classes && Array.isArray(student.classes)) {
            for (const cls of student.classes) {
              // Store all original fields for export and DB
              const fullClass = {
                ...cls,
                class_id: cls.class_id ?? null,
                department: cls.department ?? null,
                course_num: cls.course_num ?? null,
                section: cls.section,
                semester: cls.semester ?? null,
                year: cls.year ?? null,
                credits: cls.credits ?? null,
                GPNC: cls.GPNC ?? null,
                grade: cls.grade ?? null,
              };
              const semesterId = getSemesterId(cls.semester, cls.year);
              if (!semesterMap.has(semesterId)) {
                semesterMap.set(semesterId, []);
              }
              semesterMap.get(semesterId)!.push(fullClass);
            }
          }

          // Add all transfer courses to a special "transfer" semester
          if (
            student.transfer_courses &&
            Array.isArray(student.transfer_courses) &&
            student.transfer_courses.length > 0
          ) {
            // Use reserved semesterId 67 and term 'TRANSFER'
            const transferSemesterId = 67;
            const transferClasses = student.transfer_courses.map(
              (transfer: { department?: string; course_num?: number; credits?: number; grade?: string }) => ({
                class_id: null,
                department: transfer.department ?? null,
                course_num: transfer.course_num ?? null,
                section: null,
                semester: "TRANSFER",
                year: null,
                credits: transfer.credits ?? null,
                GPNC: null,
                grade: transfer.grade ?? null,
              }),
            );
            semesterMap.set(transferSemesterId, transferClasses);
          }

          // Create StudentSemester documents for each term, and track cumulative credits/GPA as of each term
          const studentSemesterIds: Types.ObjectId[] = [];
          let runningCredits = 0;
          for (const [semesterId, classes] of semesterMap.entries()) {
            // Calculate term GPA and credits
            let termCredits = 0;
            let termGradePoints = 0;
            let termGpaCourseCount = 0;

            const courseEntryIds: Types.ObjectId[] = [];

            for (const cls of classes) {
              // If this is a transfer semester, always set status to COMPLETED
              const isTransferSemester = cls.semester === "TRANSFER";
              const entry = new StudentSemesterEntryModel({
                status: isTransferSemester
                  ? EnrollmentStatus.COMPLETED
                  : cls.grade
                    ? EnrollmentStatus.COMPLETED
                    : EnrollmentStatus.ENROLLED,
                gradeSymbol: cls.grade || undefined,
                workload: cls.credits,
                class_id: cls.class_id ?? null,
                department: cls.department ?? null,
                course_num: cls.course_num ?? null,
                section: cls.section,
                semester: cls.semester ?? null,
                year: cls.year ?? null,
                credits: cls.credits ?? null,
                GPNC: cls.GPNC ?? null,
                grade: cls.grade ?? null,
              });
              await entry.save();
              courseEntryIds.push(entry._id);

              // Calculate term GPA
              const gradeInfo = isGradeSymbol(cls.grade) ? getGradeBySymbol(cls.grade) : undefined;
              const credits = cls.credits || 0;
              if (!isTransferSemester && gradeInfo) {
                if (!gradeInfo.includeInGpa || cls.GPNC) {
                  termCredits += credits;
                } else {
                  termCredits += credits;
                  termGradePoints += gradeInfo.gpaValue * credits;
                  termGpaCourseCount++;
                }
              }
            }

            // Update running totals for cumulative credits (if needed for standing, but not for DB)
            runningCredits += termCredits;
            const termGpa = termGpaCourseCount > 0 ? termGradePoints / termCredits : 0.0;

            // Create StudentSemester document (no cumulative fields, handled by AcademicRecord hook)
            const studentSemester = new StudentSemesterModel({
              termGpa: parseFloat(termGpa.toFixed(2)),
              credits: termCredits,
              courses: courseEntryIds,
              semester: semesterId,
            });
            await studentSemester.save();
            studentSemesterIds.push(studentSemester._id);
          }

          // --- Create AccountHold documents ---
          const accountHoldIds: Types.ObjectId[] = [];
          if (student.account_holds && Array.isArray(student.account_holds)) {
            for (const hold of student.account_holds) {
              // Map YAML fields to schema camelCase only
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const mappedHold: any = {
                type: hold.type,
                description: hold.description,
                department: hold.department,
                note: hold.note || "",
                placedAt: hold.placedAt ? new Date(hold.placedAt) : undefined,
                placedByUser: hold.placedByUser || undefined,
              };
              // Remove undefined fields
              Object.keys(mappedHold).forEach((k) => mappedHold[k] === undefined && delete mappedHold[k]);
              try {
                const created = await AccountHoldModel.create(mappedHold);
                accountHoldIds.push(created._id);
              } catch (err) {
                errors.push(
                  `Failed to import account hold for student ${student.SBU_ID}: ${err instanceof Error ? err.message : String(err)}`,
                );
              }
            }
          }

          // --- Create Waiver documents for time conflicts ---
          const waiverIds: Types.ObjectId[] = [];
          if (student.waived_time_conflicts && Array.isArray(student.waived_time_conflicts)) {
            for (const waiver of student.waived_time_conflicts) {
              // Map YAML fields to schema
              // eslint-disable-next-line @typescript-eslint/no-explicit-any
              const mappedWaiver: any = {
                type: waiver.type,
                description: waiver.description || waiver.reason,
                grantedAt: waiver.grantedAt ? new Date(waiver.grantedAt) : undefined,
                grantedByUser: waiver.grantedByUser || undefined,
                note: waiver.note || "",
                target:
                  waiver.course1 && waiver.course2 ? { course1: waiver.course1, course2: waiver.course2 } : undefined,
              };
              // Remove undefined fields
              Object.keys(mappedWaiver).forEach((k) => mappedWaiver[k] === undefined && delete mappedWaiver[k]);
              try {
                const created = await WaiverModel.create(mappedWaiver);
                waiverIds.push(created._id);
              } catch (err) {
                errors.push(
                  `Failed to import waiver for student ${student.SBU_ID}: ${err instanceof Error ? err.message : String(err)}`,
                );
              }
            }
          }

          // --- Link to existing Program documents ---
          const programIds: Types.ObjectId[] = [];
          const plannedProgramIds: Types.ObjectId[] = [];

          // Helper to find program by code or name
          async function findProgramByCodeOrName(codeOrName: string, type: string) {
            return await ProgramModel.findOne({
              $or: [
                { name: { $regex: codeOrName, $options: "i" } },
                { programCode: { $regex: codeOrName, $options: "i" } },
              ],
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

          // Ensure all planned fields and requirement_versions are arrays
          let parsedAuditLog: any[] = [];
          if (Array.isArray(student.auditLog)) {
            parsedAuditLog = student.auditLog;
          } else if (typeof student.auditLog === "string") {
            try {
              parsedAuditLog = JSON.parse(student.auditLog);
              if (!Array.isArray(parsedAuditLog)) parsedAuditLog = [];
            } catch {
              parsedAuditLog = [];
            }
          }
          const academicRecord = new AcademicRecordModel({
            completedSemesters: studentSemesterIds,
            plannedSchedules: plannedScheduleIds,
            programs: programIds,
            standing,
            graduationTerm: student.graduation ?? null,
            accountHolds: accountHoldIds,
            waivedTimeConflicts: waiverIds,
            declaredMajors: Array.isArray(student.majors) ? student.majors : [],
            declaredMinors: Array.isArray(student.minors) ? student.minors : [],
            plannedMajors: Array.isArray(student.planned_majors) ? student.planned_majors : [],
            plannedMinors: Array.isArray(student.planned_minors) ? student.planned_minors : [],
            degrees: Array.isArray(student.degrees) ? student.degrees : [],
            plannedDegrees: Array.isArray(student.planned_degrees) ? student.planned_degrees : [],
            majorRequirementVersions: Array.isArray(student.major_requirement_versions)
              ? student.major_requirement_versions
              : [],
            minorRequirementVersions: Array.isArray(student.minor_requirement_versions)
              ? student.minor_requirement_versions
              : [],
            plannedMajorRequirementVersions: Array.isArray(student.planned_major_requirement_versions)
              ? student.planned_major_requirement_versions
              : [],
            plannedMinorRequirementVersions: Array.isArray(student.planned_minor_requirement_versions)
              ? student.planned_minor_requirement_versions
              : [],
            universityEntry: student.university_entry ?? null,
            AOI: student.AOI,
            directAdmit: student.direct_admit,
            college: student.college,
            auditLog: parsedAuditLog,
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
            // AOI, directAdmit, college, degrees, auditLog are now in AcademicRecord
          });
          imported++;
        } catch (err) {
          console.error(
            `[importUsers] Error importing student SBU_ID: ${student.SBU_ID} - ${err instanceof Error ? err.message : String(err)}`,
          );
          errors.push(`Failed to import student ${student.email}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }

    const message =
      errors.length > 0 || warnings.length > 0
        ? `Imported ${imported} users with ${warnings.length} warnings and ${errors.length} errors`
        : `Successfully imported ${imported} users`;

    return ApiResponse.success(
      message,
      { success: true, message, imported, skipped, warnings, errors },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ApiResponse.fail(
      `Failed to parse YAML: ${err instanceof Error ? err.message : String(err)}`,
      StatusCodes.BAD_REQUEST,
      { general: ["Failed to parse YAML"] },
    );
  }
}

/**
 * Import academic calendar from YAML content
 * Creates or updates Semester documents with important dates
 */
export async function importAcademicCalendar(yamlContent: string): Promise<ReturnType<typeof ApiResponse.success>> {
  try {
    const data = yaml.parse(yamlContent);
    const calendar = data.academic_calendar;
    if (!calendar) {
      return ApiResponse.fail("Invalid YAML format: missing 'academic_calendar' key", StatusCodes.BAD_REQUEST, {
        general: ["Invalid format"],
      });
    }
    let term: string | undefined;
    let year: number | undefined;
    if (typeof calendar.term === "object" && calendar.term.semester && calendar.term.year) {
      // Normalize to Term enum values (capitalized) - respects semester schema enum validation
      const rawTerm = String(calendar.term.semester);
      year = Number(calendar.term.year);

      // Map YAML variations to exact Term enum values
      const termLower = rawTerm.toLowerCase();
      if (termLower === "summeri" || termLower === "summer i") {
        term = Term.SUMMER_I; // "Summer I"
      } else if (termLower === "summerii" || termLower === "summer ii") {
        term = Term.SUMMER_II; // "Summer II"
      } else if (termLower === "fall") {
        term = Term.FALL; // "Fall"
      } else if (termLower === "spring") {
        term = Term.SPRING; // "Spring"
      } else if (termLower === "winter") {
        term = Term.WINTER; // "Winter"
      } else {
        // If already capitalized correctly, validate it's a valid Term enum value
        const validTerms = Object.values(Term);
        if (validTerms.includes(rawTerm as Term)) {
          term = rawTerm;
        } else {
          return ApiResponse.fail(
            `Invalid term value: '${rawTerm}'. Expected: ${validTerms.join(", ")}`,
            StatusCodes.BAD_REQUEST,
            { general: [`Invalid term: ${rawTerm}`] },
          );
        }
      }
    } else {
      return ApiResponse.fail("Invalid or missing 'term' or 'year' in academic_calendar", StatusCodes.BAD_REQUEST, {
        general: ["Missing or invalid term/year"],
      });
    }

    // Map term string to code (winter=1, spring=5, summer i=6, summer ii=7, fall=8)
    // Using Term enum values as keys to ensure alignment with schema
    const termCodeMap: Record<string, number> = {
      [Term.WINTER]: 1,
      [Term.SPRING]: 5,
      [Term.SUMMER_I]: 6,
      [Term.SUMMER_II]: 7,
      [Term.FALL]: 8,
    };
    // Normalize term string for summer i/ii
    const semCode = termCodeMap[term] || 8;
    // Get term code
    if (semCode === undefined) {
      // This should never happen if validation above is correct
      return ApiResponse.fail(
        `Invalid term value: '${term}'. Expected: ${Object.values(Term).join(", ")}`,
        StatusCodes.BAD_REQUEST,
        { general: [`Invalid term: ${term}`] },
      );
    }

    // Generate semester ID: 1XXY where XX is last 2 digits of year, Y is term code
    // Example: Fall 2025 = 1258 (1 + 25 + 8)
    const yearLastTwo = year % 100;
    const semId = 1000 + yearLastTwo * 10 + semCode;

    // Helper to parse dates
    const asDate = (val: unknown) => {
      if (val === undefined || val === null) return null;
      const d = new Date(String(val));
      return isNaN(d.getTime()) ? null : d;
    };

    // Map possible YAML keys to schema fields, accept alternate names
    const mappedDates: Record<string, Date | null> = {
      majorMinorChangeStart: asDate(calendar.major_and_minor_changes_start || calendar.major_and_minor_changes_begin),
      majorMinorChangeEnd: asDate(calendar.major_and_minor_changes_end || calendar.major_and_minor_changes_finish),
      semesterEnd: asDate(calendar.semester_end),
      courseWithdrawalEnd: asDate(calendar.course_withdrawal_ends || calendar.course_withdrawal_end),
      waitlistProcessEnd: asDate(calendar.waitlist_process_ends || calendar.waitlist_process_end),
      waitlistDate: asDate(calendar.waitlist || calendar.waitlist_date),
      GPNCSelectionEnd: asDate(calendar.GPNC_selection_ends || calendar.GPNC_selection_end),
      lateRegistrationEnd: asDate(calendar.late_registration_ends || calendar.late_registration_end),
      advancedRegistrationBegins: asDate(calendar.advanced_registration_begins || calendar.advanced_registration_begin),
    };

    // Build update object only with provided/non-null dates
    const updateObj: Record<string, unknown> = {
      sem_id: semId,
      term: term,
      year: year,
    };
    for (const [k, v] of Object.entries(mappedDates)) {
      if (v) updateObj[k] = v;
    }

    await SemesterModel.findOneAndUpdate({ sem_id: semId }, updateObj, { upsert: true, new: true });

    return ApiResponse.success(
      "Successfully imported academic calendar",
      { success: true, message: "Academic calendar imported", imported: 1, skipped: 0 },
      StatusCodes.OK,
    );
  } catch (err: unknown) {
    return ApiResponse.fail(
      `Failed to import academic calendar: ${err instanceof Error ? err.message : String(err)}`,
      StatusCodes.BAD_REQUEST,
      { general: ["Failed to import"] },
    );
  }
}

/**
 * Import graduation requirements from YAML content
 * Creates university-level requirements and SBC definitions
 */
export async function importGraduationRequirements(yamlContent: string): Promise<ApiResponse<ImportResult>> {
  let importResult: ImportResult = {
    success: false,
    message: "",
    imported: 0,
    skipped: 0,
  };

  let errors: string[] = [];
  let warnings: string[] = [];

  try {
    // TODO: may need to have some way of selecting which ones don't allow dupes
    const data = yaml.parse(yamlContent);

    // the file format for general requirements is different from the normal requirements
    // it immediately has a field called graduation_requirements
    if (data.graduation_requirements) {
      // this is a general grad file
      const gradReqs = data.graduation_requirements;
      // create a university schema node for the minimum credits
      const minCreditsRequisite = {
        type: "ATTRIBUTE",
        attribute: "CREDITS",
        value: gradReqs.minimum_credits || 120,
        comparisonOps: ComparisonOps.gte,
      };

      await UniversityRequirementModel.updateOne(
        { type: "CREDITS_TOTAL" },
        { $set: { type: "CREDITS_TOTAL", requisite: minCreditsRequisite } },
        { upsert: true },
      );
      importResult.imported += 1;
      // create a university schema node for the SBCs
      let SBCsRequisite = {
        type: "AND",
        children: [] as Requisite[],
      };

      for (const sbc of gradReqs.SBCs || []) {
        if (sbc === "LANG") {
          continue;
        }
        const sbcNode = {
          type: "QUERY",
          minCount: 1,
          sbc: sbc as string,
        } as const;
        SBCsRequisite.children.push(sbcNode);
      }

      const langExemptions = gradReqs.LANG_exemptions;
      const langNode = {
        type: "OR",
        children: [
          {
            type: "QUERY",
            minCount: 1,
            sbc: "LANG",
          },
          {
            type: "ATTRIBUTE",
            attribute: "MAJOR",
            value: langExemptions || [],
            comparison: ComparisonOps.in_college,
          },
        ] as Requisite[],
      } as const;

      SBCsRequisite.children.push(langNode);
      await UniversityRequirementModel.updateOne(
        { type: "SBC" },
        { $set: { type: "SBC", requisite: SBCsRequisite } },
        { upsert: true },
      );
      importResult.imported += 1;
    } else {
      for (let i = 0; i < data.length; i++) {
        try {
          const programData = data[i];

          // try to find if such a programData with this version already exists
          const query = {
            type: programData.type,
            name: programData.name,
            effectiveTerm: programData.effectiveTerm,
          };

          const existingProgram = await ProgramModel.findOne(query);

          if (existingProgram) {
            importResult.skipped += 1;
            warnings.push(`Program ${programData.name} for term ${programData.effectiveTerm} already exists - skipped`);
            continue;
          }

          // There is no duplicate
          const admissionReq = programData.admissionRequisite;
          const degreeReq = programData.degreeRequisite;
          const newProgram = new ProgramModel({
            type: programData.type as ProgramType,
            name: programData.name,
            programCode: programData.programCode || undefined,
            degree: programData.degree || "",
            admissionRequisite: admissionReq || null,
            degreeRequisite: degreeReq,
            effectiveTerm: programData.effectiveTerm,
            excludedMajors: programData.excludedMajors || [],
            excludedMinors: programData.excludedMinors || [],
            college: programData.college,
          });
          await newProgram.save();
          importResult.imported += 1;
        } catch (err: unknown) {
          errors.push(`Failed to import program ${data[i].name}: ${err instanceof Error ? err.message : String(err)}`);
        }
      }
    }
    importResult.success = true;
    importResult.message = "Graduation requirements imported";
    importResult.errors = errors;
    importResult.warnings = warnings;
    return {
      type: "simple",
      success: true,
      message: "Graduation requirements imported",
      data: importResult,
      statusCode: StatusCodes.OK,
    };
  } catch (err: unknown) {
    return {
      type: "error",
      success: false,
      message: `Failed to import graduation requirements: ${err instanceof Error ? err.message : String(err)}`,
      data: null,
      statusCode: StatusCodes.BAD_REQUEST,
    };
  }
}

/**
 * Import room capacities from YAML content
 * Creates Location documents for each room
 */
export async function importRooms(yamlContent: string): Promise<ReturnType<typeof ApiResponse.success>> {
  try {
    const data = yaml.parse(yamlContent);
    let imported = 0;
    const errors: string[] = [];

    if (!data.rooms || !Array.isArray(data.rooms)) {
      return ApiResponse.fail("Invalid YAML format: missing 'rooms' array", StatusCodes.BAD_REQUEST, {
        general: ["Invalid format"],
      });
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

    return ApiResponse.success(message, { success: true, message, imported, skipped: 0, errors }, StatusCodes.OK);
  } catch (err: unknown) {
    return ApiResponse.fail(
      `Failed to import rooms: ${err instanceof Error ? err.message : String(err)}`,
      StatusCodes.BAD_REQUEST,
      { general: ["Failed to import"] },
    );
  }
}
