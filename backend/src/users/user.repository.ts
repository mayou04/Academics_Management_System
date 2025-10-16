import { Student, User as UserModel } from "@/db/user.schema";
import type { User } from "@/users/user.types";

// MongoDB-based operations

export async function searchUsers(
  searchType?: string,
  searchValue?: string,
  _major?: string,
  _gradTerm?: string,
): Promise<User[]> {
  // Aggregation pipeline for searching by academic record fields
  const match: Record<string, any> = {};
  if (searchType && searchValue) {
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

  const users = await UserModel.aggregate([
    { $match: { role: "0" } },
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
  ]);
  return users.map((u) => ({
    id: u._id.toString(),
    SBU_ID: u.SBU_ID,
    name: u.name,
    email: u.email,
    role: u.role.toString(),
    academicRecord: u.academicRecord,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
  }));
}

export async function getAllUsers(): Promise<User[]> {
  const users = await UserModel.find().lean();
  return users.map((u) => ({
    id: u._id.toString(),
    SBU_ID: u.SBU_ID,
    name: u.name,
    email: u.email,
    role: u.role.toString(),
    createdAt: (u as any).createdAt,
    updatedAt: (u as any).updatedAt,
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
        { path: "waivedTimeConflicts", populate: { path: "grantedByUser", select: "name email" } },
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
    role: user.role.toString(),
    academicRecord: user.academicRecord,
    createdAt: (user as any).createdAt,
    updatedAt: (user as any).updatedAt,
  } as unknown as User;
}

export async function getUserBySbuId(sbuId: number): Promise<User | null> {
  const user = await Student.findOne({ SBU_ID: sbuId })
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
    role: user.role.toString(),
    academicRecord: user.academicRecord,
    createdAt: (user as any).createdAt,
    updatedAt: (user as any).updatedAt,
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
    SBU_ID: user.SBU_ID,
    name: user.name,
    email: user.email,
    role: user.role.toString(),
    academicRecord: user.academicRecord,
    createdAt: (user as any).createdAt,
    updatedAt: (user as any).updatedAt,
  } as unknown as User;
}

export async function createUser(user: Omit<User, "id" | "createdAt" | "updatedAt">): Promise<User> {
  const newUserDoc = await UserModel.create({
    SBU_ID: user.SBU_ID,
    name: user.name,
    email: user.email,
    role: user.role,
  });

  return {
    id: newUserDoc._id.toString(),
    SBU_ID: newUserDoc.SBU_ID,
    name: newUserDoc.name,
    email: newUserDoc.email,
    role: newUserDoc.role.toString(),
    createdAt: (newUserDoc as any).createdAt,
    updatedAt: (newUserDoc as any).updatedAt,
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
    role: updated.role.toString(),
    createdAt: (updated as any).createdAt,
    updatedAt: (updated as any).updatedAt,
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
    role: deleted.role.toString(),
    createdAt: (deleted as any).createdAt,
    updatedAt: (deleted as any).updatedAt,
  };
}
