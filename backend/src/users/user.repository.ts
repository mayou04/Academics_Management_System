import { Student, User as UserModel } from "@/db/user.schema";
import type { User } from "@/users/user.types";
import { UserRole } from "@/types/enums";

// MongoDB-based operations

/**
 * Get all users with optional filtering, population, and pagination.
 * @param filter - Partial<User> filter for query
 * @param options - { populate?: string[], skip?: number, limit?: number }
 */
export async function getAllUsers(
  filter?: Partial<User>,
  options?: { populate?: string[]; skip?: number; limit?: number },
): Promise<User[]> {
  const query: Record<string, unknown> = {};
  if (filter) {
    if (filter.id) query._id = filter.id;
    if (filter.SBU_ID) query.SBU_ID = filter.SBU_ID;
    if (filter.name) query.name = { $regex: filter.name, $options: "i" };
    if (filter.email) query.email = filter.email;
    if (filter.role) query.role = filter.role;
    if (filter.graduationTerm) query.graduationTerm = filter.graduationTerm;
    if (filter.major) query.major = filter.major;
    // Add more fields as needed
  }

  let q = UserModel.find(query);
  if (options?.populate) {
    for (const field of options.populate) {
      q = q.populate(field);
    }
  }
  if (options?.skip) q = q.skip(options.skip);
  if (options?.limit) q = q.limit(options.limit);

  const users = await q.lean();
  return users.map((u) => ({
    id: u._id.toString(),
    SBU_ID: u.SBU_ID,
    name: u.name,
    email: u.email,
    role: u.role as UserRole,
    createdAt: u.createdAt as Date,
    updatedAt: u.updatedAt as Date,
    // Optionally include other populated fields
    ...(u.academicRecord && { academicRecord: u.academicRecord }),
    ...(u.major && { major: u.major }),
    ...(u.graduationTerm && { graduationTerm: u.graduationTerm }),
  }));
}

export async function getUserById(id: string): Promise<User | null> {
  const user = await Student.findById(id)
    .populate({
      path: "academicRecord",
      populate: [
        { path: "programs" },
        { path: "completedSemesters", populate: { path: "courses" } },
        { path: "accountHolds" },
        { path: "waivedTimeConflicts" },
      ],
    })
    .lean();

  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    SBU_ID: user.SBU_ID,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    academicRecord: user.academicRecord,
    createdAt: user.createdAt as Date,
    updatedAt: user.updatedAt as Date,
  } as unknown as User;
}

// TODO: should be changed to getStudentByEmail if we're only finding students
export async function getUserByEmail(email: string): Promise<User | null> {
  const user = await Student.findOne({ email })
    .populate({
      path: "academicRecord",
      populate: [
        { path: "programs" },
        { path: "completedSemesters", populate: { path: "courses" } },
        { path: "accountHolds" },
        { path: "waivedTimeConflicts" },
      ],
    })
    .lean();

  if (!user) {
    return null;
  }

  return {
    id: user._id.toString(),
    SBU_ID: user.SBU_ID,
    name: user.name,
    email: user.email,
    role: user.role as UserRole,
    academicRecord: user.academicRecord,
    createdAt: user.createdAt as Date,
    updatedAt: user.updatedAt as Date,
  } as unknown as User;
}

// TODO: implement logic for import users? idk why i was writing here imma be honest - wilson

export async function createUser(user: Partial<User>): Promise<User> {
  const newUserDoc = await UserModel.create({
    SBU_ID: user.SBU_ID ?? generateUniqueSBU_ID(),
    email: user.email,
    name: user.name,
    picture: user.picture,
    role: user.role ?? UserRole.Student, // TODO: currently defaults to Student, update this
  });

  return {
    id: newUserDoc._id.toString(),
    SBU_ID: newUserDoc.SBU_ID,
    name: newUserDoc.name,
    email: newUserDoc.email,
    role: newUserDoc.role as UserRole,
    createdAt: newUserDoc.createdAt as Date,
    updatedAt: newUserDoc.updatedAt as Date,
  };
}

export async function updateUser(id: string, updates: Partial<Omit<User, "id" | "createdAt">>): Promise<User | null> {
  const updated = await UserModel.findByIdAndUpdate(id, updates, { new: true }).lean();
  if (!updated) return null;

  return {
    id: updated._id.toString(),
    SBU_ID: updated.SBU_ID,
    name: updated.name,
    email: updated.email,
    role: updated.role as UserRole,
    createdAt: updated.createdAt as Date,
    updatedAt: updated.updatedAt as Date,
  };
}

export async function deleteUser(id: string): Promise<User | null> {
  const deleted = await UserModel.findByIdAndDelete(id).lean();
  if (!deleted) return null;

  return {
    id: deleted._id.toString(),
    SBU_ID: deleted.SBU_ID,
    name: deleted.name,
    email: deleted.email,
    role: deleted.role as UserRole,
    createdAt: deleted.createdAt as Date,
    updatedAt: deleted.updatedAt as Date,
  };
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
