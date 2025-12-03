/**
 * Import Service - Handles importing users, courses, schedules, and academic calendars
 * TP: GPT-4.1 - Fixed user import consistency, schedule inconsistency detection, improved course import logic
 */
import { StatusCodes } from "http-status-codes";
import yaml from "yaml";

import {
  CourseModel,
  CourseSectionModel,
  AcademicRecordModel,
  ProgramModel,
  UniversityRequirementModel,
  LocationModel,
  SemesterModel,
  AcademicAdvisorModel,
  InstructorModel,
  RegistrarModel,
  StudentModel,
} from "@/db/models";

import { type Requisite } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { ComparisonOps, Term } from "@shared/_legacy";
import { parseGradeString } from "@shared/grades";
import { ProgramType } from "@shared/academic";
import { SemesterTerm, getSemesterIdFromObj } from "@shared/semesterTerm";
import { UserRole } from "@shared/user";

import {
  ImportClass,
  ImportStudentSemesterEntry,
  ImportTransferClass,
  ImportPlannedClass,
  ImportAccountHold,
  ImportWaiver,
} from "./import.types";
import {
  createStudentSemestersFromEntries,
  createPlannedStudentSemestersFromEntries,
  createAccountHoldsFromEntries,
  createWaiversFromEntries,
} from "./import.repository";
import { RawProgram } from "./import.types";
import { relinkInstructorSchedules } from "../scraper/relink.service";
import { linkStudentEntriesToCourseSections, linkAcademicRecordPrograms } from "@/db/referenceLinker";
import { parseRequisite, setRequisiteFlags, createLogicalNode } from "../parser/course-parser";

/**
 * Result of schedule inconsistency detection for a student
 */
interface ScheduleInconsistency {
  sbuId: number;
  studentName: string;
  inconsistencies: {
    classId: number;
    department: string;
    courseNumber: number;
    section: string;
    semester: number;
    reason: string;
  }[];
}

/**
 * Detect inconsistencies between a student's imported class schedule and the course sections in the database.
 * Checks each non-transfer class to see if:
 * 1. The course section exists in the database for that term
 * 2. The section details match (class number, department, course number, section)
 *
 * Note: If a course isn't found for the requested semester but exists for another semester,
 * the import process will automatically create a copy via findOrCreateCourse fallback logic.
 * We only report inconsistencies if NO version of the course exists anywhere.
 *
 * @param studentClasses - Array of imported class entries from YAML
 * @param sbuId - Student's SBU ID for reporting
 * @param studentName - Student's name for reporting
 * @returns Object containing detected inconsistencies
 */
async function detectScheduleInconsistencies(
  studentClasses: ImportClass[],
  sbuId: number,
  studentName: string,
): Promise<ScheduleInconsistency | null> {
  const inconsistencies: ScheduleInconsistency["inconsistencies"] = [];

  for (const classEntry of studentClasses) {
    const semesterId = getSemesterIdFromObj(classEntry);
    const normalizedSection = normalizeSectionNumber(classEntry.section);

    // First, check if this course exists for the given semester
    let course = await CourseModel.findOne({
      department: classEntry.department,
      number: classEntry.course_num,
      semesterId: semesterId,
    });

    if (!course) {
      // Check if course exists for ANY semester (fallback check)
      const anySemesterCourse = await CourseModel.findOne({
        department: classEntry.department,
        number: classEntry.course_num,
      });

      if (anySemesterCourse) {
        // Course exists for another semester - import process will auto-create for this semester
        // This is expected behavior, not an inconsistency - skip to next class
        continue;
      }

      // Course doesn't exist anywhere - this is a real inconsistency
      inconsistencies.push({
        classId: classEntry.class_id,
        department: classEntry.department,
        courseNumber: classEntry.course_num,
        section: normalizedSection,
        semester: semesterId,
        reason: `Course ${classEntry.department}${classEntry.course_num} not found in catalog (checked all semesters)`,
      });
      continue;
    }

    // Course exists for this semester, now check if the specific section exists
    const section = await CourseSectionModel.findOne({
      course: course._id,
      semesterId: semesterId,
      sectionNumber: normalizedSection,
    });

    if (!section) {
      inconsistencies.push({
        classId: classEntry.class_id,
        department: classEntry.department,
        courseNumber: classEntry.course_num,
        section: normalizedSection,
        semester: semesterId,
        reason: `Section ${normalizedSection} of ${classEntry.department}${classEntry.course_num} not found in schedule for semester ${semesterId}`,
      });
      continue;
    }

    // Section exists, check if class number matches
    if (section.classNumber !== classEntry.class_id) {
      inconsistencies.push({
        classId: classEntry.class_id,
        department: classEntry.department,
        courseNumber: classEntry.course_num,
        section: normalizedSection,
        semester: semesterId,
        reason: `Class number mismatch for ${classEntry.department}${classEntry.course_num} section ${normalizedSection}: imported ${classEntry.class_id}, database has ${section.classNumber}`,
      });
    }
  }

  if (inconsistencies.length > 0) {
    return {
      sbuId,
      studentName,
      inconsistencies,
    };
  }

  return null;
}

/**
 * Normalize section number to match PDF import format
 * Converts numeric sections to zero-padded strings (e.g., 1 -> "01", 2 -> "02")
 * Leaves non-numeric sections unchanged (e.g., "R01", "L02")
 */
export function normalizeSectionNumber(section: string | number): string {
  const sectionStr = String(section);
  // If it's purely numeric and less than 2 digits, pad with zero
  if (/^\d+$/.test(sectionStr) && sectionStr.length < 2) {
    return sectionStr.padStart(2, "0");
  }
  return sectionStr;
}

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

        // Check for placement exam references in prerequisites and log warning
        const prereqText = String(c.prerequisites || "");
        const hasPlacementExam =
          /placement\s+(?:exam|test|examination)|(?:math|mathematics)\s+placement|level\s+\d+.*?(?:on|in)\s+(?:the\s+)?(?:math|placement)|MPE\s+level/i.test(
            prereqText,
          );

        if (hasPlacementExam) {
          console.log(
            `[IMPORT WARN] ${rawCode}: Prerequisites contain placement exam reference that cannot be automatically verified`,
          );
          console.log(`              "${prereqText.substring(0, 150)}${prereqText.length > 150 ? "..." : ""}"`);
        }

        // TODO: sbcs should be an array regardless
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

        // TODO: Use DB defaults for firstOfferedSemesterId and lastOfferedSemesterId for now, until we keep multiple catalogs
        // const firstOfferedSemesterId = c.firstOfferedSemesterId ? Number(c.firstOfferedSemesterId) : 1001;
        // const lastOfferedSemesterId = c.lastOfferedSemesterId ? Number(c.lastOfferedSemesterId) : 9998;
        // Read semesterId from YAML, fallback to undefined
        const semesterId = c.semesterId ? Number(c.semesterId) : undefined;

        // Parse requisites
        const prereqStr = String(c.prerequisites || "");
        const coreqStr = String(c.corequisites || "");
        const preOrCoreqStr = String(c.preOrCorequisite || c.preOrCore || "");

        const prereqNode = parseRequisite(prereqStr);
        if (prereqNode) setRequisiteFlags(prereqNode, true, false);

        const coreqNode = parseRequisite(coreqStr);
        if (coreqNode) setRequisiteFlags(coreqNode, false, true);

        const preOrCoreqNode = parseRequisite(preOrCoreqStr);
        if (preOrCoreqNode) setRequisiteFlags(preOrCoreqNode, true, true);

        const children = [prereqNode, coreqNode, preOrCoreqNode].filter((n): n is Requisite => n !== null);
        let finalRequisite = null;
        if (children.length > 0) {
          finalRequisite = createLogicalNode("AND", children);
        }

        const filter = { department, number };
        const update = {
          $set: {
            courseCode: department + number,
            department,
            number,
            credits,
            requisite: finalRequisite || {},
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
            semesterId, // <-- set semesterId if present
            // firstOfferedSemesterId,
            // lastOfferedSemesterId,
            preOrCorequisite: String(c.preOrCorequisite || c.preOrCore || ""),
          },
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
    if (Array.isArray(data?.registrars)) {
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
    if (Array.isArray(data?.academic_advisors)) {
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

    // Import instructors (SBU_ID strict, overwrite if other fields match)
    if (Array.isArray(data?.instructors)) {
      for (const instructor of data.instructors) {
        try {
          // Check for existing by SBU_ID first
          const sbuMatch = await InstructorModel.findOne({ SBU_ID: instructor.SBU_ID });
          if (sbuMatch) {
            errors.push(
              `Instructor with SBU_ID ${instructor.SBU_ID} already exists - import denied (${instructor.email})`,
            );
            skipped++;
            continue;
          }
          // Check for existing by email or name
          const otherMatch = await InstructorModel.findOne({
            $or: [{ email: instructor.email }, { name: `${instructor.first_name} ${instructor.last_name}` }],
          });
          if (otherMatch) {
            // Overwrite all info except _id
            await InstructorModel.updateOne(
              { _id: otherMatch._id },
              {
                SBU_ID: instructor.SBU_ID,
                name: `${instructor.first_name} ${instructor.last_name}`,
                email: instructor.email,
                role: UserRole.Instructor,
              },
              { upsert: false },
            );
            warnings.push(`Instructor overwritten (matched email/name, new SBU_ID: ${instructor.SBU_ID})`);
            skipped++;
            continue;
          }
          await InstructorModel.create({
            SBU_ID: instructor.SBU_ID,
            name: `${instructor.first_name} ${instructor.last_name}`,
            email: instructor.email,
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
    if (Array.isArray(data?.students)) {
      for (const student of data.students) {
        try {
          // Check if user already exists by SBU_ID
          const existing = await StudentModel.findOne({ SBU_ID: student.SBU_ID });
          if (existing) {
            warnings.push(`User with SBU_ID ${student.SBU_ID} already exists - skipped`);
            skipped++;
            continue;
          }

          // Detect schedule inconsistencies before creating student records
          // Only check non-transfer classes
          const studentName = `${student.first_name} ${student.last_name}`;
          if (Array.isArray(student?.classes) && student.classes.length > 0) {
            const scheduleCheck = await detectScheduleInconsistencies(
              student.classes as ImportClass[],
              student.SBU_ID,
              studentName,
            );

            if (scheduleCheck && scheduleCheck.inconsistencies.length > 0) {
              // Add detailed warnings for each inconsistency
              warnings.push(
                `[SCHEDULE INCONSISTENCY] Student ${studentName} (${student.SBU_ID}) has ${scheduleCheck.inconsistencies.length} schedule inconsistencies:`,
              );
              for (const inc of scheduleCheck.inconsistencies) {
                warnings.push(`  - ${inc.reason}`);
              }
            }
          }

          // Map course_plan YAML array to ImportPlannedClass[]
          const plannedEntries: ImportPlannedClass[] = [];
          if (Array.isArray(student?.course_plan)) {
            for (const planned of student.course_plan) {
              plannedEntries.push({
                _department: planned.department,
                _courseNumber: planned.course_num,
                _semester: getSemesterIdFromObj(planned),
                credits: planned.credits,
              });
            }
          }

          // Group classes by semester; map YAML to ImportStudentSemesterEntry[]
          const allEntries: ImportStudentSemesterEntry[] = [];
          if (Array.isArray(student?.classes)) {
            for (const _class of student.classes as ImportClass[]) {
              allEntries.push({
                _classNumber: _class.class_id,
                _department: _class.department,
                _courseNumber: _class.course_num,
                _sectionNumber: normalizeSectionNumber(_class.section), // Normalize to match PDF format
                _semester: getSemesterIdFromObj(_class),
                credits: _class.credits,
                GPNC: _class.GPNC ? parseGradeString(String(_class.GPNC)) : undefined,
                grade: _class.grade ? parseGradeString(String(_class.grade)) : undefined,
                isTransfer: false,
              });
            }
          }
          if (Array.isArray(student?.transfer_courses)) {
            for (const _class of student.transfer_courses as ImportTransferClass[]) {
              // Handle non-numeric course numbers (e.g., placement tests like LVL9)
              let courseNumber = _class.course_num;
              if (_class.course_num && typeof _class.course_num !== "number" && isNaN(Number(_class.course_num))) {
                console.warn(
                  `[importUsers] Non-numeric course_num "${_class.course_num}" for student ${student.SBU_ID} - storing as 0 with original in class field`,
                );
                courseNumber = 0; // Use 0 as placeholder for non-numeric course numbers
              }
              allEntries.push({
                _department: _class.department,
                _courseNumber: courseNumber,
                _semester: SemesterTerm.Transfer,
                credits: _class.credits,
                GPNC: undefined,
                grade: _class.grade ? parseGradeString(String(_class.grade)) : undefined,
                class: _class.class ?? undefined,
                university: _class.university ?? undefined,
                isTransfer: true,
              });
            }
          }

          const plannedStudentSemesterIds = await createPlannedStudentSemestersFromEntries(plannedEntries);
          const completedStudentSemesterIds = await createStudentSemestersFromEntries(allEntries);

          // Create Semester documents for all semesters found in classes (so they appear in registration dropdown)
          const allSemesterIds = new Set<number>();
          for (const entry of [...allEntries, ...plannedEntries]) {
            if (entry._semester && entry._semester !== SemesterTerm.Transfer) {
              allSemesterIds.add(entry._semester);
            }
          }
          for (const semesterId of allSemesterIds) {
            await SemesterModel.findOneAndUpdate({ semesterId }, { semesterId }, { upsert: true, new: true });
          }

          // Map account_holds YAML array to ImportAccountHold[]
          const accountHoldEntries: ImportAccountHold[] = [];
          if (Array.isArray(student?.account_holds)) {
            for (const hold of student.account_holds) {
              accountHoldEntries.push({
                type: hold.type,
                description: hold.description,
                department: hold.department,
                note: hold.note,
                placedAt: hold.placedAt,
                placedByUser: hold.placedByUser,
              });
            }
          }
          const accountHoldIds = await createAccountHoldsFromEntries(accountHoldEntries);

          // Map waived_time_conflicts YAML array to ImportWaiver[]
          const waiverEntries: ImportWaiver[] = [];
          if (Array.isArray(student?.waived_time_conflicts)) {
            for (const waiver of student.waived_time_conflicts) {
              waiverEntries.push({
                type: waiver.type,
                description: waiver.description,
                reason: waiver.reason,
                grantedAt: waiver.grantedAt,
                grantedByUser: waiver.grantedByUser,
                note: waiver.note,
                target:
                  waiver.course1 && waiver.course2 ? { course1: waiver.course1, course2: waiver.course2 } : undefined,
              });
            }
          }

          // Create waivers and get their ObjectIds
          const waiverIds = await createWaiversFromEntries(waiverEntries);

          const programs: RawProgram[] = [];
          const plannedPrograms: RawProgram[] = [];

          // Helper to ensure we have clean arrays and filter out null/undefined values
          const ensureArray = (val: unknown): unknown[] => {
            if (val === undefined || val === null) return [];
            if (Array.isArray(val)) {
              return val.filter((v) => v !== null && v !== undefined);
            }
            return [];
          };

          // Get all program-related arrays with safe defaults
          const majorsArray = ensureArray(student.majors);
          const degreesArray = ensureArray(student.degrees);
          const majorReqVersions = ensureArray(student.major_requirement_versions);
          const minorsArray = ensureArray(student.minors);
          const minorReqVersions = ensureArray(student.minor_requirement_versions);
          const plannedMajorsArray = ensureArray(student.planned_majors);
          const plannedDegreesArray = ensureArray(student.planned_degrees);
          const plannedMajorReqVersions = ensureArray(student.planned_major_requirement_versions);
          const plannedMinorsArray = ensureArray(student.planned_minors);
          const plannedMinorReqVersions = ensureArray(student.planned_minor_requirement_versions);

          // If student has majors/minors but no requirement versions, use university_entry as default
          const defaultReqVersion = student.university_entry || null;

          [
            {
              type: ProgramType.Major,
              codes: majorsArray,
              degrees: degreesArray,
              requirementVersions: majorReqVersions,
              defaultVersion: defaultReqVersion,
              out: programs,
            },
            {
              type: ProgramType.Minor,
              codes: minorsArray,
              degrees: undefined,
              requirementVersions: minorReqVersions,
              defaultVersion: defaultReqVersion,
              out: programs,
            },
            {
              type: ProgramType.Major,
              codes: plannedMajorsArray,
              degrees: plannedDegreesArray,
              requirementVersions: plannedMajorReqVersions,
              defaultVersion: defaultReqVersion,
              out: plannedPrograms,
            },
            {
              type: ProgramType.Minor,
              codes: plannedMinorsArray,
              degrees: undefined,
              requirementVersions: plannedMinorReqVersions,
              defaultVersion: defaultReqVersion,
              out: plannedPrograms,
            },
          ].forEach(({ type, codes, degrees, requirementVersions, defaultVersion, out }) => {
            // Skip if no codes to process
            if (codes.length === 0) return;

            // Warn if there's a mismatch between codes and requirement versions
            if (codes.length !== requirementVersions.length) {
              console.warn(
                `[importUsers] ${type} count (${codes.length}) does not match requirement versions count (${requirementVersions.length}) for student ${student.SBU_ID}`,
              );

              // If we have codes but missing requirement versions, use default
              if (requirementVersions.length === 0 && defaultVersion) {
                console.warn(
                  `[importUsers] Using university_entry as default requirement version for ${type}s of student ${student.SBU_ID}`,
                );
                for (let i = 0; i < codes.length; i++) {
                  requirementVersions.push(defaultVersion);
                }
              }
            }

            // Process each program entry
            const maxLength = Math.max(codes.length, requirementVersions.length);
            for (let i = 0; i < maxLength; i++) {
              const code = codes[i];
              const reqVersion = requirementVersions[i] || defaultVersion;

              if (!code) {
                continue;
              }

              if (!reqVersion) {
                console.warn(
                  `[importUsers] Skipping ${type} "${code}" for student ${student.SBU_ID} - no requirement version available (not in YAML and no university_entry fallback)`,
                );
                continue;
              }

              // Type assertions after null checks
              const codeStr = String(code);
              const degreeStr = degrees?.[i] ? String(degrees[i]) : "";

              out.push({
                type,
                code: codeStr,
                degree: degreeStr,
                requirementVersion: getSemesterIdFromObj(reqVersion as { year: number | string; semester: string }),
              });
            }
          });

          // --- Create academic record with all populated data ---
          // Calculate standing if not provided
          // delegate to mongoose middlewares

          // Ensure all planned fields and requirement_versions are arrays
          let parsedAuditLog: unknown[] = [];
          // Support both snake_case (audit_log) and camelCase (auditLog) for backwards compatibility
          const auditLogData = student.audit_log || student.auditLog;
          if (Array.isArray(auditLogData)) {
            parsedAuditLog = auditLogData;
          } else if (typeof auditLogData === "string") {
            try {
              parsedAuditLog = JSON.parse(auditLogData);
              if (!Array.isArray(parsedAuditLog)) parsedAuditLog = [];
            } catch {
              parsedAuditLog = [];
            }
          }
          const academicRecord = new AcademicRecordModel({
            _programs: programs,
            _plannedPrograms: plannedPrograms,
            completedSemesters: completedStudentSemesterIds,
            plannedSchedules: plannedStudentSemesterIds,
            graduationSemester: student.graduation ? getSemesterIdFromObj(student.graduation) : null,
            accountHolds: accountHoldIds,
            waivedTimeConflicts: waiverIds,
            universityEntry: student?.university_entry ? getSemesterIdFromObj(student.university_entry) : undefined,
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
            picture: "https://via.placeholder.com/150?text=No+Picture",
            role: UserRole.Student,
            academicRecord: academicRecord._id,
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

    // After all user imports, relink instructor schedules
    try {
      const { warnings: relinkWarnings, errors: relinkErrors } = await relinkInstructorSchedules({});
      warnings.push(...relinkWarnings.map((w: string) => `Relink: ${w}`));
      errors.push(...relinkErrors.map((e: string) => `Relink: ${e}`));
    } catch (err) {
      errors.push(`Failed to relink instructor schedules: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Link academic record programs to Program documents
    try {
      await linkAcademicRecordPrograms();
    } catch (err) {
      errors.push(`Failed to link academic record programs: ${err instanceof Error ? err.message : String(err)}`);
    }

    // Link student schedule entries to course sections
    try {
      await linkStudentEntriesToCourseSections();
    } catch (err) {
      errors.push(
        `Failed to link student entries to course sections: ${err instanceof Error ? err.message : String(err)}`,
      );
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

    // Helper to parse dates as New York timezone
    // The dates in the YAML are in New York time (EST/EDT), not UTC
    const asDate = (val: unknown) => {
      if (val === undefined || val === null) return null;
      const dateStr = String(val);

      // Parse as YYYY-MM-DD format and treat as New York timezone
      // The input like "2025-10-24" represents midnight in New York time
      // We need to convert this to the equivalent UTC time for storage
      if (/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        const [year, month, day] = dateStr.split("-").map(Number);

        // Create a temporary date to check if this date falls in DST
        // We create it as if it were UTC first, just to determine the month/day
        const checkDate = new Date(Date.UTC(year, month - 1, day));

        // Determine offset: EDT is UTC-4 (April-October), EST is UTC-5 (November-March)
        const offsetHours = isDST(checkDate) ? 4 : 5;

        // Now create the actual UTC date representing midnight in NY
        // If it's midnight in NY and NY is UTC-4, then UTC time is 4 hours ahead
        // Example: 2025-10-24 00:00 EDT = 2025-10-24 04:00 UTC
        const utcDate = new Date(Date.UTC(year, month - 1, day, offsetHours, 0, 0));
        return isNaN(utcDate.getTime()) ? null : utcDate;
      }

      // Fallback for other date formats
      const d = new Date(dateStr);
      return isNaN(d.getTime()) ? null : d;
    };

    // Helper to determine if a date is in Daylight Saving Time for US Eastern timezone
    function isDST(date: Date): boolean {
      // DST in US: second Sunday in March to first Sunday in November
      const year = date.getFullYear();

      // Find second Sunday in March
      const marchFirst = new Date(year, 2, 1); // March is month 2
      const marchFirstDay = marchFirst.getDay();
      const secondSundayMarch = 8 + ((7 - marchFirstDay) % 7);
      const dstStart = new Date(year, 2, secondSundayMarch, 2); // 2 AM

      // Find first Sunday in November
      const novFirst = new Date(year, 10, 1); // November is month 10
      const novFirstDay = novFirst.getDay();
      const firstSundayNov = 1 + ((7 - novFirstDay) % 7);
      const dstEnd = new Date(year, 10, firstSundayNov, 2); // 2 AM

      return date >= dstStart && date < dstEnd;
    }

    // Map possible YAML keys to schema fields, accept alternate names
    // Order matches the schema definition in semester.schema.ts
    const mappedDates: Record<string, Date | null> = {
      majorMinorChangeStart: asDate(calendar.major_and_minor_changes_start || calendar.major_and_minor_changes_begin),
      majorMinorChangeEnd: asDate(calendar.major_and_minor_changes_end || calendar.major_and_minor_changes_finish),
      semesterEnd: asDate(calendar.semester_end),
      courseWithdrawalEnd: asDate(calendar.course_withdrawal_ends || calendar.course_withdrawal_end),
      waitlistDate: asDate(calendar.waitlist || calendar.waitlist_date),
      waitlistProcessEnd: asDate(calendar.waitlist_process_ends || calendar.waitlist_process_end),
      GPNCSelectionEnd: asDate(calendar.GPNC_selection_ends || calendar.GPNC_selection_end),
      lateRegistration: asDate(calendar.late_registration_ends || calendar.late_registration_end),
      advancedRegistrationBegins: asDate(calendar.advanced_registration_begins || calendar.advanced_registration_begin),
    };

    // Build update object only with provided/non-null dates
    const updateObj: Record<string, unknown> = {
      semesterId: semId,
    };
    for (const [k, v] of Object.entries(mappedDates)) {
      if (v) updateObj[k] = v;
    }

    await SemesterModel.findOneAndUpdate({ semesterId: semId }, updateObj, { upsert: true, new: true });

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
        comparison: ComparisonOps.gte,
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
            effectiveSemester: programData.effectiveSemester ?? programData.effectiveTerm,
          };

          const existingProgram = await ProgramModel.findOne(query);

          if (existingProgram) {
            importResult.skipped += 1;
            warnings.push(
              `Program ${programData.name} for semester ${programData.effectiveSemester ?? programData.effectiveTerm} already exists - skipped`,
            );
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
            effectiveSemester: programData.effectiveSemester ?? programData.effectiveTerm,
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
