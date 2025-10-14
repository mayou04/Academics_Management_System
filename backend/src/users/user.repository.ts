import { Student, User as UserModel } from "@/db/user.schema";
import type { User } from "@/users/user.types";

// MongoDB-based operations

export async function searchUsers(name?: string, major?: string, gradTerm?: string): Promise<User[]> {
  const query: Record<string, unknown> = { role: "0" }; // Student role

  if (name) {
    query.name = { $regex: name, $options: "i" };
  }

  const users = await UserModel.find(query).lean();
  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role.toString(),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));
}

export async function getAllUsers(): Promise<User[]> {
  const users = await UserModel.find().lean();
  return users.map((u) => ({
    id: u._id.toString(),
    name: u.name,
    email: u.email,
    role: u.role.toString(),
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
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
    name: user.name,
    email: user.email,
    role: user.role.toString(),
    academicRecord: user.academicRecord,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  } as unknown as User;
}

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
    name: user.name,
    email: user.email,
    role: user.role.toString(),
    academicRecord: user.academicRecord,
    createdAt: user.createdAt,
    updatedAt: user.updatedAt,
  } as unknown as User;
}

export async function createUser(user: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
  const newUserDoc = await UserModel.create({
    name: user.name,
    email: user.email,
    role: user.role,
  });

  return {
    id: newUserDoc._id.toString(),
    name: newUserDoc.name,
    email: newUserDoc.email,
    role: newUserDoc.role.toString(),
    createdAt: newUserDoc.createdAt,
    updatedAt: newUserDoc.updatedAt,
  };
}

export async function updateUser(id: string, updates: Partial<Omit<User, "id" | "createdAt">>): Promise<User | null> {
  const updated = await UserModel.findByIdAndUpdate(id, updates, { new: true }).lean();
  if (!updated) return null;

  return {
    id: updated._id.toString(),
    name: updated.name,
    email: updated.email,
    role: updated.role.toString(),
    createdAt: updated.createdAt,
    updatedAt: updated.updatedAt,
  };
}

export async function deleteUser(id: string): Promise<User | null> {
  const deleted = await UserModel.findByIdAndDelete(id).lean();
  if (!deleted) return null;

  return {
    id: deleted._id.toString(),
    name: deleted.name,
    email: deleted.email,
    role: deleted.role.toString(),
    createdAt: deleted.createdAt,
    updatedAt: deleted.updatedAt,
  };
}
