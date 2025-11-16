import { AcademicAdvisorModel, UserModel } from "@/db/user.schema";
import { getYearAndTermFromSemesterId, getTermName } from "@shared/semesterTerm";
import type { AcademicAdvisor, BaseUser, User } from "@app-types";
import { AdvisorLevel, CollegeType, UserRole } from "@app-types/enums";
import { Types, type Model, type UpdateQuery } from "mongoose";

// MongoDB-based operations
import {
  AcademicRecordModel,
  AccountHoldModel,
  StudentSemesterEntryModel,
  StudentSemesterModel,
  WaiverModel,
} from "@/db/academic.schema";
import { SemesterModel } from "@/db/semester.schema";
import YAML from "yaml";

/**
 * Export a user as YAML by SBU_ID (works for any user type).
 * Output matches the structure of users1.yaml, but only includes the single user in the appropriate array.
 */
export async function exportUserYamlBySbuId(sbuId: number): Promise<string | null> {
  const users = await getUsers({ SBU_ID: sbuId }, { limit: 1 });
  if (!users || users.length === 0) return null;
  const user = users[0];

  let yamlObj: Record<string, unknown> = {};
  switch (user.role) {
    case UserRole.Registrar:
      yamlObj.registrars = [
        {
          SBU_ID: user.SBU_ID,
          first_name: user.name?.split(" ")[0] || "",
          last_name: user.name?.split(" ").slice(1).join(" ") || "",
          email: user.email,
        },
      ];
      break;
    case UserRole.AcademicAdvisor:
      yamlObj.academic_advisors = [
        {
          SBU_ID: user.SBU_ID,
          first_name: user.name?.split(" ")[0] || "",
          last_name: user.name?.split(" ").slice(1).join(" ") || "",
          email: user.email,
          level: user.level || "department",
          academic_unit: user.academicUnit,
        },
      ];
      break;
    case UserRole.Instructor:
      yamlObj.instructors = [
        {
          SBU_ID: user.SBU_ID,
          first_name: user.name?.split(" ")[0] || "",
          last_name: user.name?.split(" ").slice(1).join(" ") || "",
          email: user.email,
        },
      ];
      break;
    case UserRole.Student: {
      // Populate all referenced fields for student export
      let ar: Record<string, unknown> | null = user.academicRecord as Record<string, unknown> | null;
      if (typeof ar === "string") {
        const fetched = await AcademicRecordModel.findById(ar).lean();
        ar = fetched ?? null;
      }
      if (!ar) {
        yamlObj.students = [
          {
            SBU_ID: user.SBU_ID,
            first_name: user.name?.split(" ")[0] || "",
            last_name: user.name?.split(" ").slice(1).join(" ") || "",
            email: user.email,
          },
        ];
        break;
      }

      // Programs (majors/minors)
      // Map majors, degrees, major/minor req versions from _programs
      let majors: string[] = [];
      let degrees: string[] = [];
      let majorRequirementVersions: { semester: string; year: number }[] = [];
      let minors: string[] = [];
      let minorRequirementVersions: { semester: string; year: number }[] = [];
      type ProgramObj = { type: string; code: string; degree: string; requirementVersion?: number };
      if (Array.isArray(ar._programs)) {
        for (const prog of ar._programs as ProgramObj[]) {
          if (prog.type === "Major") {
            majors.push(prog.code);
            degrees.push(prog.degree);
            if (prog.requirementVersion) {
              const { year, term } = getYearAndTermFromSemesterId(prog.requirementVersion);
              majorRequirementVersions.push({ semester: getTermName(term), year });
            }
          } else if (prog.type === "Minor") {
            minors.push(prog.code);
            if (prog.requirementVersion) {
              const { year, term } = getYearAndTermFromSemesterId(prog.requirementVersion);
              minorRequirementVersions.push({ semester: getTermName(term), year });
            }
          }
        }
      }

      // Map planned majors/minors, degrees, req versions from _plannedPrograms
      let plannedMajors: string[] = [];
      let plannedDegrees: string[] = [];
      let plannedMajorRequirementVersions: { semester: string; year: number }[] = [];
      let plannedMinors: string[] = [];
      let plannedMinorRequirementVersions: { semester: string; year: number }[] = [];
      if (Array.isArray(ar._plannedPrograms)) {
        for (const prog of ar._plannedPrograms as ProgramObj[]) {
          if (prog.type === "Major") {
            plannedMajors.push(prog.code);
            plannedDegrees.push(prog.degree);
            if (prog.requirementVersion) {
              const { year, term } = getYearAndTermFromSemesterId(prog.requirementVersion);
              plannedMajorRequirementVersions.push({ semester: getTermName(term), year });
            }
          } else if (prog.type === "Minor") {
            plannedMinors.push(prog.code);
            if (prog.requirementVersion) {
              const { year, term } = getYearAndTermFromSemesterId(prog.requirementVersion);
              plannedMinorRequirementVersions.push({ semester: getTermName(term), year });
            }
          }
        }
      }

      // university_entry
      let universityEntry = null;
      if (ar.universityEntry && typeof ar.universityEntry === "number") {
        const { year, term } = getYearAndTermFromSemesterId(ar.universityEntry);
        universityEntry = { semester: getTermName(term), year };
      }

      // completedSemesters: populate and flatten classes, reconstruct original fields
      type ExportedClass = {
        class_id: number | null;
        department: string | null;
        courseNumber: number | null;
        section: string | null;
        semester: string | null;
        year: number | null;
        credits: number | null;
        GPNC: string | null;
        grade: string | null;
        class: string | null;
        university: string | null;
      };
      let classes: ExportedClass[] = [];
      let transferCourseEntries: ExportedClass[] = [];
      if (Array.isArray(ar.completedSemesters)) {
        for (const semId of ar.completedSemesters) {
          const sem = await StudentSemesterModel.findById(semId).lean();
          if (sem && Array.isArray(sem.courses)) {
            for (const entryId of sem.courses) {
              const entry = await StudentSemesterEntryModel.findById(entryId).lean();
              if (entry) {
                let semester: string | null = null;
                let year: number | null = null;
                if (sem && typeof sem.semester === "number") {
                  const { year: y, term } = getYearAndTermFromSemesterId(sem.semester);
                  semester = getTermName(term);
                  year = y;
                }
                // If semester is 67 (Transfer), treat as transfer course
                if (sem.semester === 67 || semester === "Transfer") {
                  transferCourseEntries.push({
                    class_id: entry._classNumber ?? null,
                    department: entry._department ?? null,
                    courseNumber: entry._courseNumber ?? null,
                    section: entry._sectionNumber ?? null,
                    semester,
                    year,
                    credits: entry.attemptedCredits ?? null,
                    GPNC: entry.GPNC ?? null,
                    grade: entry.gradeSymbol ?? null,
                    class: entry.class ?? null,
                    university: entry.university ?? null,
                  });
                } else {
                  classes.push({
                    class_id: entry._classNumber ?? null,
                    department: entry._department ?? null,
                    courseNumber: entry._courseNumber ?? null,
                    section: entry._sectionNumber ?? null,
                    semester,
                    year,
                    credits: entry.attemptedCredits ?? null,
                    GPNC: entry.GPNC ?? null,
                    grade: entry.gradeSymbol ?? null,
                    class: entry.class ?? null,
                    university: entry.university ?? null,
                  });
                }
              }
            }
          }
        }
      }

      // graduationTerm: populate semester info if possible
      let graduation = null;
      if (ar.graduationTerm) {
        const sem = await SemesterModel.findById(ar.graduationTerm).lean();
        if (sem) {
          graduation = { semester: sem._id };
        }
      }

      // transfer_courses
      let transferCourses = Array.isArray(ar.transferCourses) ? ar.transferCourses : [];

      yamlObj.students = [
        Object.assign(
          {
            SBU_ID: user.SBU_ID,
            first_name: user.name?.split(" ")[0] || "",
            last_name: user.name?.split(" ").slice(1).join(" ") || "",
            email: user.email,
            university_entry: universityEntry,
            direct_admit: ar.directAdmit ?? null,
            AOI: ar.AOI ?? null,
            college: ar.college ?? null,
            majors,
            degrees,
            major_requirement_versions: majorRequirementVersions,
            minors,
            minor_requirement_versions: minorRequirementVersions,
            planned_majors: plannedMajors,
            planned_major_requirement_versions: plannedMajorRequirementVersions,
            planned_degrees: plannedDegrees,
            planned_minors: plannedMinors,
            planned_minor_requirement_versions: plannedMinorRequirementVersions,
            graduation,
            transfer_courses: transferCourses
              .map((tc) => {
                return {
                  class: tc.class ?? undefined,
                  university: tc.university ?? undefined,
                  credits: tc.credits ?? undefined,
                  department: tc.department ?? null,
                  course_num: tc.course_num ?? null,
                  grade: tc.grade ?? null,
                };
              })
              .concat(
                transferCourseEntries.map((tc) => {
                  return {
                    class: tc.class ?? undefined,
                    university: tc.university ?? undefined,
                    credits: tc.credits ?? undefined,
                    department: tc.department ?? null,
                    course_num: tc.courseNumber ?? null,
                    grade: tc.grade ?? null,
                  };
                }),
              ),
            classes: classes.map((c) => {
              // Format section as string (01, 02, R01, etc.)
              let section: string | null = null;
              if (c.section != null) {
                if (/^\d+$/.test(c.section)) {
                  section = c.section.padStart(2, "0");
                } else {
                  section = c.section;
                }
              }
              // Fix semester values (e.g., SummerI)
              let semester = c.semester;
              return {
                class_id: c.class_id ?? undefined,
                department: c.department ?? null,
                course_num: c.courseNumber ?? null,
                section: section,
                semester: semester ?? undefined,
                year: c.year ?? undefined,
                credits: c.credits ?? undefined,
                GPNC: c.GPNC ?? null,
                grade: c.grade ?? null,
              };
            }),
            course_plan: (() => {
              // Helper to clean up null/undefined fields
              type CoursePlanEntry = {
                department?: string | number | null | undefined;
                course_num?: string | number | null | undefined;
                semester?: string | number | null | undefined;
                year?: string | number | null | undefined;
                credits?: string | number | null | undefined;
              };
              const clean = (obj: CoursePlanEntry): CoursePlanEntry => {
                const out: CoursePlanEntry = {};
                for (const k of Object.keys(obj) as (keyof CoursePlanEntry)[]) {
                  if (obj[k] !== null && obj[k] !== undefined && obj[k] !== "") out[k] = obj[k];
                }
                return out;
              };
              let plan: CoursePlanEntry[] = [];
              if (Array.isArray(ar.coursePlan)) {
                plan = plan.concat(
                  ar.coursePlan.map((cp) =>
                    clean({
                      department: cp.department,
                      course_num: cp.course_num,
                      semester: cp.semester,
                      year: cp.year,
                      credits: cp.credits,
                    }),
                  ),
                );
              }
              // Merge in plannedSchedules if present (flatten courses)
              if (Array.isArray(ar.plannedSchedules)) {
                for (const sched of ar.plannedSchedules) {
                  let semesterName: string | undefined = undefined;
                  let yearValue: number | undefined = undefined;
                  if (sched.semester && typeof sched.semester === "number") {
                    const { year, term } = getYearAndTermFromSemesterId(sched.semester);
                    semesterName = getTermName(term);
                    yearValue = year;
                  } else {
                    semesterName = sched.semester ?? undefined;
                    yearValue = sched.year ?? undefined;
                  }
                  if (Array.isArray(sched.courses)) {
                    for (const entry of sched.courses) {
                      plan.push(
                        clean({
                          department: entry.department ?? entry._department ?? undefined,
                          course_num: entry.course_num ?? entry._courseNumber ?? undefined,
                          semester: semesterName,
                          year: yearValue,
                          credits: entry.credits ?? entry.attemptedCredits ?? undefined,
                        }),
                      );
                    }
                  }
                }
              }
              return plan;
            })(),
          },
          // Only include if non-empty
          Array.isArray(ar.accountHolds) && ar.accountHolds.length > 0
            ? {
                account_holds: (
                  await Promise.all(
                    (ar.accountHolds as (string | Types.ObjectId)[]).map(async (holdId) => {
                      const hold = await AccountHoldModel.findById(holdId).lean();
                      if (!hold) return null;
                      return {
                        type: hold.type,
                        description: hold.description,
                        placedAt: hold.placedAt,
                        placedByUser: hold.placedByUser,
                        department: hold.department,
                        note: hold.note || "",
                      };
                    }),
                  )
                ).filter(Boolean),
              }
            : {},
          Array.isArray(ar.waivedTimeConflicts) && ar.waivedTimeConflicts.length > 0
            ? {
                waived_time_conflicts: (
                  await Promise.all(
                    (ar.waivedTimeConflicts as (string | Types.ObjectId)[]).map(async (waiverId) => {
                      const waiver = await WaiverModel.findById(waiverId).lean();
                      if (!waiver) return null;
                      return {
                        type: waiver.type,
                        description: waiver.description,
                        grantedAt: waiver.grantedAt,
                        grantedByUser: waiver.grantedByUser,
                        note: waiver.note || "",
                        ...(waiver.target && typeof waiver.target === "object" ? waiver.target : {}),
                      };
                    }),
                  )
                ).filter(Boolean),
              }
            : {},
          Array.isArray(ar.auditLog) && ar.auditLog.length > 0
            ? {
                auditLog: (ar.auditLog as Record<string, unknown>[]).map((entry) => {
                  if (!entry || typeof entry !== "object") return entry;
                  const copy = { ...entry };
                  delete (copy as Record<string, unknown>)._id;
                  return copy;
                }),
              }
            : {},
        ),
      ];
      break;
    }
    default:
      // fallback: just dump the user object
      yamlObj.users = [user];
  }
  return YAML.stringify(yamlObj);
}

/**
 * Get all users with optional filtering, advanced search, and pagination.
 * @param filter - Partial<User> filter for query
 * @param options - { skip?: number, limit?: number, searchType?: string, searchValue?: string }
 */
export async function getUsers(
  filter?: Partial<User>,
  options?: { skip?: number; limit?: number; searchType?: string; searchValue?: string },
): Promise<Array<BaseUser & Partial<User>>> {
  const match: Record<string, unknown> = {};

  // Advanced search logic (from searchUsers)
  if (options?.searchType && options?.searchValue) {
    const { searchType, searchValue } = options;
    switch (searchType) {
      case "name":
        match["name"] = { $regex: searchValue, $options: "i" };
        break;
      case "studentId":
      case "SBU_ID":
        match["SBU_ID"] = parseInt(searchValue) || 0;
        break;
      case "email":
        match["email"] = { $regex: searchValue, $options: "i" };
        break;
      case "role":
        match["role"] = { $regex: searchValue, $options: "i" };
        break;
      case "major":
        match["academicRecord.programs.type"] = { $regex: "Major", $options: "i" };
        match["$or"] = [
          { "academicRecord.programs.name": { $regex: searchValue, $options: "i" } },
          { "academicRecord.programs.programCode": { $regex: searchValue, $options: "i" } },
        ];
        break;
      case "minor":
        match["academicRecord.programs.type"] = { $regex: "Minor", $options: "i" };
        match["$or"] = [
          { "academicRecord.programs.name": { $regex: searchValue, $options: "i" } },
          { "academicRecord.programs.programCode": { $regex: searchValue, $options: "i" } },
        ];
        break;
      case "graduation":
      case "gradTerm":
        match["academicRecord.graduationTerm"] = { $regex: searchValue, $options: "i" };
        break;
      case "aoi":
        match["academicRecord.AOI"] = { $regex: searchValue, $options: "i" };
        break;
      case "college":
        match["academicRecord.college"] = { $regex: searchValue, $options: "i" };
        break;
      case "degree":
      case "degrees":
        match["academicRecord.degrees"] = { $regex: searchValue, $options: "i" };
        break;
      default:
        // Fallback: try both root and academicRecord
        match[searchType] = { $regex: searchValue, $options: "i" };
        match["academicRecord." + searchType] = { $regex: searchValue, $options: "i" };
    }
  }

  // Optionally merge in filter-based query
  if (filter) {
    if (filter.SBU_ID) match.SBU_ID = filter.SBU_ID;
    if (filter.name) match.name = { $regex: filter.name, $options: "i" };
    if (filter.email) match.email = filter.email;
    if (filter.role) match.role = filter.role;
  }

  const pipeline = [
    {
      $lookup: {
        from: "academicrecords",
        localField: "academicRecord",
        foreignField: "_id",
        as: "academicRecord",
      },
    },
    { $unwind: { path: "$academicRecord", preserveNullAndEmptyArrays: true } },
    // Deep populate referenced fields in academicRecord
    {
      $lookup: {
        from: "accountholds",
        localField: "academicRecord.accountHolds",
        foreignField: "_id",
        as: "academicRecord.accountHolds",
      },
    },
    {
      $lookup: {
        from: "waivers",
        localField: "academicRecord.waivedTimeConflicts",
        foreignField: "_id",
        as: "academicRecord.waivedTimeConflicts",
      },
    },
    {
      $lookup: {
        from: "waivers",
        localField: "academicRecord.degreeRequirementWaivers",
        foreignField: "_id",
        as: "academicRecord.degreeRequirementWaivers",
      },
    },
    {
      $lookup: {
        from: "studentsemesters",
        localField: "academicRecord.completedSemesters",
        foreignField: "_id",
        as: "academicRecord.completedSemesters",
        pipeline: [
          {
            $lookup: {
              from: "studentsemesterentries",
              localField: "courses",
              foreignField: "_id",
              as: "courses",
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: "studentsemesters",
        localField: "academicRecord.plannedSchedules",
        foreignField: "_id",
        as: "academicRecord.plannedSchedules",
        pipeline: [
          {
            $lookup: {
              from: "studentsemesterentries",
              localField: "courses",
              foreignField: "_id",
              as: "courses",
            },
          },
        ],
      },
    },
    {
      $lookup: {
        from: "logentries",
        localField: "academicRecord.auditLog",
        foreignField: "_id",
        as: "academicRecord.auditLog",
      },
    },
    {
      $lookup: {
        from: "programdeclarationrequests",
        localField: "academicRecord.programDeclarationRequests",
        foreignField: "_id",
        as: "academicRecord.programDeclarationRequests",
        pipeline: [
          {
            $lookup: {
              from: "programs",
              localField: "program",
              foreignField: "_id",
              as: "program",
            },
          },
          { $unwind: { path: "$program", preserveNullAndEmptyArrays: true } },
        ],
      },
    },
    {
      $lookup: {
        from: "programs",
        localField: "academicRecord.programs",
        foreignField: "_id",
        as: "academicRecord.programs",
      },
    },
    {
      $lookup: {
        from: "programs",
        localField: "academicRecord.plannedPrograms",
        foreignField: "_id",
        as: "academicRecord.plannedPrograms",
      },
    },
    // Add more lookups as needed for other referenced fields
    { $match: match },
    ...(options?.skip ? [{ $skip: options.skip }] : []),
    ...(options?.limit ? [{ $limit: options.limit }] : []),
  ];

  // console.log("[getUsers] match:", JSON.stringify(match));
  // console.log("[getUsers] aggregation pipeline:", JSON.stringify(pipeline));

  const users = await UserModel.aggregate(pipeline);

  // console.log(
  //   "[getUsers] Aggregated users:",
  //   users.map((u) => ({ SBU_ID: u.SBU_ID, name: u.name, role: u.role, keys: Object.keys(u) })),
  // );

  const mapped = users.map((u) => {
    const baseUser = {
      _id: u._id.toString(),
      SBU_ID: u.SBU_ID,
      name: u.name,
      email: u.email,
      picture: u.picture ?? "/images/default-avatar.png",
      role: u.role as UserRole,
      createdAt: u.createdAt as Date,
      updatedAt: u.updatedAt as Date,
      ...u,
    };

    // Only include academicRecord for Students
    if (u.role === UserRole.Student && u.academicRecord) {
      return {
        ...baseUser,
        academicRecord: u.academicRecord,
      };
    }

    // For non-students, exclude academicRecord
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { academicRecord, ...rest } = baseUser;
    return rest;
  });
  // console.log(
  //   "[getUsers] mapped users:",
  //   mapped.map((u) => ({ SBU_ID: u.SBU_ID, name: u.name, role: u.role, email: u.email })),
  // );
  return mapped;
}

// TODO: implement logic for batch import users
export async function createUser(user: Partial<User>): Promise<User> {
  const newUserDoc = await UserModel.create({
    SBU_ID: user.SBU_ID ?? (await generateUniqueSBU_ID()),
    email: user.email,
    name: user.name,
    picture: user.picture,
    role: user.role ?? UserRole.Student, // TODO: currently defaults to Student, update this
  });

  switch (newUserDoc.role) {
    case UserRole.Student:
      return {
        _id: newUserDoc._id.toString(),
        SBU_ID: newUserDoc.SBU_ID,
        name: newUserDoc.name,
        email: newUserDoc.email,
        picture: newUserDoc.picture ?? "/images/default-avatar.png",
        role: UserRole.Student,
        createdAt: newUserDoc.createdAt as Date,
        updatedAt: newUserDoc.updatedAt as Date,
        // academicRecord will be undefined on creation
      };
    case UserRole.Instructor:
      return {
        _id: newUserDoc._id.toString(),
        SBU_ID: newUserDoc.SBU_ID,
        name: newUserDoc.name,
        email: newUserDoc.email,
        picture: newUserDoc.picture ?? "/images/default-avatar.png",
        role: UserRole.Instructor,
        createdAt: newUserDoc.createdAt as Date,
        updatedAt: newUserDoc.updatedAt as Date,
        schedules: {},
        permissionRequests: [],
      };
    case UserRole.Registrar:
      return {
        _id: newUserDoc._id.toString(),
        SBU_ID: newUserDoc.SBU_ID,
        name: newUserDoc.name,
        email: newUserDoc.email,
        picture: newUserDoc.picture ?? "/images/default-avatar.png",
        role: UserRole.Registrar,
        createdAt: newUserDoc.createdAt as Date,
        updatedAt: newUserDoc.updatedAt as Date,
      };
    case UserRole.AcademicAdvisor:
      return {
        _id: newUserDoc._id.toString(),
        SBU_ID: newUserDoc.SBU_ID,
        name: newUserDoc.name,
        email: newUserDoc.email,
        picture: newUserDoc.picture ?? "/images/default-avatar.png",
        role: UserRole.AcademicAdvisor,
        createdAt: newUserDoc.createdAt as Date,
        updatedAt: newUserDoc.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: [""],
        permissionRequests: [],
      };
    default:
      throw new Error("Unknown user role");
  }
}

export async function updateUser(id: string, updates: Partial<User>): Promise<User | null> {
  const updated = await UserModel.findByIdAndUpdate(id, updates, { new: true }).lean();
  if (!updated) return null;

  switch (updated.role) {
    case UserRole.Student:
      return {
        _id: updated._id.toString(),
        SBU_ID: updated.SBU_ID,
        name: updated.name,
        email: updated.email,
        picture: updated.picture ?? "/images/default-avatar.png",
        role: UserRole.Student,
        createdAt: updated.createdAt as Date,
        updatedAt: updated.updatedAt as Date,
        // academicRecord not included here
      };
    case UserRole.Instructor:
      return {
        _id: updated._id.toString(),
        SBU_ID: updated.SBU_ID,
        name: updated.name,
        email: updated.email,
        picture: updated.picture ?? "/images/default-avatar.png",
        role: UserRole.Instructor,
        createdAt: updated.createdAt as Date,
        updatedAt: updated.updatedAt as Date,
        schedules: {},
        permissionRequests: [],
      };
    case UserRole.Registrar:
      return {
        _id: updated._id.toString(),
        SBU_ID: updated.SBU_ID,
        name: updated.name,
        email: updated.email,
        picture: updated.picture ?? "/images/default-avatar.png",
        role: UserRole.Registrar,
        createdAt: updated.createdAt as Date,
        updatedAt: updated.updatedAt as Date,
      };
    case UserRole.AcademicAdvisor:
      return {
        _id: updated._id.toString(),
        SBU_ID: updated.SBU_ID,
        name: updated.name,
        email: updated.email,
        picture: updated.picture ?? "/images/default-avatar.png",
        role: UserRole.AcademicAdvisor,
        createdAt: updated.createdAt as Date,
        updatedAt: updated.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: [""],
        permissionRequests: [],
      };
    default:
      throw new Error("Unknown user role");
  }
}

export async function deleteUser(id: string): Promise<User | null> {
  const deleted = await UserModel.findByIdAndDelete(id).lean();
  if (!deleted) return null;

  switch (deleted.role) {
    case UserRole.Student:
      return {
        _id: deleted._id.toString(),
        SBU_ID: deleted.SBU_ID,
        name: deleted.name,
        email: deleted.email,
        picture: deleted.picture ?? "/images/default-avatar.png",
        role: UserRole.Student,
        createdAt: deleted.createdAt as Date,
        updatedAt: deleted.updatedAt as Date,
      };
    case UserRole.Instructor:
      return {
        _id: deleted._id.toString(),
        SBU_ID: deleted.SBU_ID,
        name: deleted.name,
        email: deleted.email,
        picture: deleted.picture ?? "/images/default-avatar.png",
        role: UserRole.Instructor,
        createdAt: deleted.createdAt as Date,
        updatedAt: deleted.updatedAt as Date,
        schedules: {},
        permissionRequests: [],
      };
    case UserRole.Registrar:
      return {
        _id: deleted._id.toString(),
        SBU_ID: deleted.SBU_ID,
        name: deleted.name,
        email: deleted.email,
        picture: deleted.picture ?? "/images/default-avatar.png",
        role: UserRole.Registrar,
        createdAt: deleted.createdAt as Date,
        updatedAt: deleted.updatedAt as Date,
      };
    case UserRole.AcademicAdvisor:
      return {
        _id: deleted._id.toString(),
        SBU_ID: deleted.SBU_ID,
        name: deleted.name,
        email: deleted.email,
        picture: deleted.picture ?? "/images/default-avatar.png",
        role: UserRole.AcademicAdvisor,
        createdAt: deleted.createdAt as Date,
        updatedAt: deleted.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: [""],
        permissionRequests: [],
      };
    default:
      throw new Error("Unknown user role");
  }
}

// TODO: temporary helper to create users for testing
export async function generateUniqueSBU_ID(min = 10000000, max = 99999999): Promise<number> {
  let sbu_id: number;
  let exists = true;
  for (let i = 0; i < 1000; i++) {
    sbu_id = Math.floor(min + Math.random() * (max - min + 1));
    exists = !!(await UserModel.exists({ SBU_ID: sbu_id }));
    if (!exists) return sbu_id;
  }
  throw new Error(`Failed to generate unique SBU_ID in range ${min}-${max}`);
}

export function toUser<T extends BaseUser>(doc: Record<string, unknown> | null): T | null {
  if (!doc) return null;
  return {
    ...doc,
    _id: doc._id?.toString() ?? "",
  } as T;
}

/**
 * Find department-level advisors for a program
 */
export async function findDepartmentAdvisors(programCode: string) {
  const advisors = await AcademicAdvisorModel.find({
    level: AdvisorLevel.Department,
    academicUnit: { $in: [programCode] },
  })
    .lean()
    .exec();

  return advisors.map((advisor) => toUser<AcademicAdvisor>(advisor)!);
}

/**
 * Find college-level advisors (for CEAS transfers)
 */
export async function findCollegeAdvisors(college: CollegeType) {
  const advisors = await AcademicAdvisorModel.find({
    level: AdvisorLevel.College,
    academicUnit: { $in: [college] },
  })
    .lean()
    .exec();

  return advisors.map((advisor) => toUser<AcademicAdvisor>(advisor)!);
}

/**
 * Add declaration to advisors' programDeclarationRequests arrays
 * Uses AcademicAdvisorModel directly to ensure discriminator fields are updated correctly
 */
export async function assignDeclarationToAdvisors(
  declarationId: string | Types.ObjectId,
  advisorIds: string[],
): Promise<void> {
  if (advisorIds.length === 0) return;

  // Use AcademicAdvisorModel instead of UserModel to ensure discriminator fields are updated
  await AcademicAdvisorModel.updateMany(
    { _id: { $in: advisorIds } },
    { $addToSet: { programDeclarationRequests: declarationId } },
  );
}

/**
 * @deprecated
 * General function to assign to all valid users something to a specific field
 * WARNING: This may not work correctly with Mongoose discriminator fields.
 * For discriminator-specific fields, use the specific discriminator model instead.
 */
export async function assignToAllUsers<T extends keyof U, U extends BaseUser & Document>(
  model: Model<U>,
  field: T,
  value: U[T],
  userIds: U["_id"][],
): Promise<void> {
  if (userIds.length === 0) return;

  await model.updateMany({ _id: { $in: userIds } }, { $addToSet: { [field]: value } } as UpdateQuery<U>);
}
