import { Student as StudentModel, User as UserModel } from "@/db/user.schema";
import { UserRole, type BaseUser, type User, type Student } from "@/users/user.types";
import type { AcademicRecord } from "@/users/academicRecord.types";

// MongoDB-based operations

// TODO: might not need this getUsers, if we have specific getRoles methods
/**
 * Get all users with optional filtering and pagination.
 * @param filter - Partial<User> filter for query
 * @param options - { skip?: number, limit?: number }
 */
export async function getUsers(
  filter?: Partial<User>,
  options?: { skip?: number; limit?: number },
): Promise<BaseUser[]> {
  const query: Record<string, unknown> = {};
  if (filter) {
    if (filter.id) query._id = filter.id;
    if (filter.SBU_ID) query.SBU_ID = filter.SBU_ID;
    if (filter.name) query.name = { $regex: filter.name, $options: "i" };
    if (filter.email) query.email = filter.email;
    if (filter.role) query.role = filter.role;
  }

  let q = UserModel.find(query);
  if (options?.skip) q = q.skip(options.skip);
  if (options?.limit) q = q.limit(options.limit);

  const users = await q.lean();
  return users.map((u) => ({
    id: u._id.toString(),
    SBU_ID: u.SBU_ID,
    name: u.name,
    email: u.email,
    picture: u.picture,
    role: u.role as UserRole,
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
    if (filter.id) query._id = filter.id;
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
        { path: "waivedTimeConflicts" },
      ],
    })
    .skip(options?.skip ?? 0)
    .limit(options?.limit ?? 0)
    .lean();

  return students.map((s) => ({
    id: s._id.toString(),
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
        id: newUserDoc._id.toString(),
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
        id: newUserDoc._id.toString(),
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
        id: newUserDoc._id.toString(),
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
        id: newUserDoc._id.toString(),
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
        id: updated._id.toString(),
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
        id: updated._id.toString(),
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
        id: updated._id.toString(),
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
        id: updated._id.toString(),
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
        id: deleted._id.toString(),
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
        id: deleted._id.toString(),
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
        id: deleted._id.toString(),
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
        id: deleted._id.toString(),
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
async function generateUniqueSBU_ID(min = 10000000, max = 99999999): Promise<number> {
  let sbu_id: number;
  let exists = true;
  for (let i = 0; i < 1000; i++) {
    sbu_id = Math.floor(min + Math.random() * (max - min + 1));
    exists = !!(await UserModel.exists({ SBU_ID: sbu_id }));
    if (!exists) return sbu_id;
  }
  throw new Error(`Failed to generate unique SBU_ID in range ${min}-${max}`);
}
