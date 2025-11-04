import { AcademicAdvisorModel, StudentModel, UserModel } from "@/db/user.schema";
import type { BaseUser, User, Student, AcademicRecord, AcademicAdvisor } from "@app-types";
import { AdvisorLevel, CollegeType, UserRole } from "@app-types/enums";
import { Types } from "mongoose";
// MongoDB-based operations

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
      case "major":
        match["academicRecord.declaredMajors"] = { $regex: searchValue, $options: "i" };
        break;
      case "minor":
        match["academicRecord.declaredMinors"] = { $regex: searchValue, $options: "i" };
        break;
      case "graduation":
      case "gradTerm":
        match["academicRecord.graduationTerm"] = { $regex: searchValue, $options: "i" };
        break;
      case "aoi":
        match["AOI"] = { $regex: searchValue, $options: "i" };
        break;
      case "college":
        match["college"] = { $regex: searchValue, $options: "i" };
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

  const users = await UserModel.aggregate([
    {
      $lookup: {
        from: "academicrecords",
        localField: "academicRecord",
        foreignField: "_id",
        as: "academicRecord",
      },
    },
    { $unwind: { path: "$academicRecord", preserveNullAndEmptyArrays: true } },
    { $match: match },
    ...(options?.skip ? [{ $skip: options.skip }] : []),
    ...(options?.limit ? [{ $limit: options.limit }] : []),
  ]);

  return users.map((u) => ({
    _id: u._id.toString(),
    SBU_ID: u.SBU_ID,
    name: u.name,
    email: u.email,
    picture: u.picture,
    role: u.role as UserRole,
    academicRecord: u.academicRecord,
    createdAt: u.createdAt as Date,
    updatedAt: u.updatedAt as Date,
  }));
}

/**
 * Get all students with optional filtering and pagination.
 * @param filter - Partial<Student> filter for query
 * @param options - { skip?: number, limit?: number }
 */
export async function getStudents(
  filter?: Partial<Student>,
  options?: { skip?: number; limit?: number },
): Promise<Student[]> {
  const query: Record<string, unknown> = {};
  if (filter) {
    if (filter._id) query._id = filter._id;
    if (filter.SBU_ID) query.SBU_ID = filter.SBU_ID;
    if (filter.name) query.name = { $regex: filter.name, $options: "i" };
    if (filter.email) query.email = filter.email;
    if (filter.role) query.role = filter.role;
    // Add filter logic for academic record
  }

  const students = await StudentModel.find(query)
    .populate<{ academicRecord: AcademicRecord }>({
      path: "academicRecord",
      populate: [
        // POPULATE WITH TYPES FOR ALL OF THESE AS WELL
        { path: "programs" },
        { path: "completedSemesters", populate: { path: "courses" } },
        { path: "accountHolds" },
        { path: "waivedTimeConflicts", populate: { path: "grantedByUser", select: "name email" } },
      ],
    })
    .skip(options?.skip ?? 0)
    .limit(options?.limit ?? 0)
    .lean();

  return students.map((s) => ({
    _id: s._id.toString(),
    SBU_ID: s.SBU_ID,
    name: s.name,
    email: s.email,
    picture: s.picture,
    role: UserRole.Student,
    academicRecord: s.academicRecord,
    createdAt: s.createdAt as Date,
    updatedAt: s.updatedAt as Date,
  }));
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
        picture: newUserDoc.picture,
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
        picture: newUserDoc.picture,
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
        picture: newUserDoc.picture,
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
        picture: newUserDoc.picture,
        role: UserRole.AcademicAdvisor,
        createdAt: newUserDoc.createdAt as Date,
        updatedAt: newUserDoc.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: "",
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
        picture: updated.picture,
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
        picture: updated.picture,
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
        picture: updated.picture,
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
        picture: updated.picture,
        role: UserRole.AcademicAdvisor,
        createdAt: updated.createdAt as Date,
        updatedAt: updated.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: "",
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
        picture: deleted.picture,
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
        picture: deleted.picture,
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
        picture: deleted.picture,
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
        picture: deleted.picture,
        role: UserRole.AcademicAdvisor,
        createdAt: deleted.createdAt as Date,
        updatedAt: deleted.updatedAt as Date,
        level: "department", // default, update as needed
        academicUnit: "",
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
    academicUnit: programCode,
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
    academicUnit: college,
  })
    .lean()
    .exec();

  return advisors.map((advisor) => toUser<AcademicAdvisor>(advisor)!);
}

/**
 * Add declaration to advisors' programDeclarationRequests arrays
 */
export async function assignDeclarationToAdvisors(
  declarationId: string | Types.ObjectId,
  advisorIds: string[],
): Promise<void> {
  if (advisorIds.length === 0) return;

  await AcademicAdvisorModel.updateMany(
    { _id: { $in: advisorIds } },
    { $addToSet: { programDeclarationRequests: declarationId } },
  );
}
