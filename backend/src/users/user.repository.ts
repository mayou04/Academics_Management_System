import { UserModel, AcademicAdvisorModel } from "../db/user.schema";
import { UserRole, AdvisorLevel } from "../../../shared/user";
import { CollegeType } from "../../../shared/academic";
import type { User, UserDTO, UserPersistence, BaseUser, AcademicAdvisor } from "../../../types/user.types";
import type { Document, Model, UpdateQuery, Types } from "mongoose";

// TODO: Implement getStudentById with correct DTO logic if needed

/**
 * Get all users with optional filtering, advanced search, and pagination.
 * @param filter - Partial<User> filter for query
 * @param options - { skip?: number, limit?: number, searchType?: string, searchValue?: string }
 */
export async function getUsers(
  filter?: Partial<User>,
  options?: { skip?: number; limit?: number; searchType?: string; searchValue?: string },
): Promise<UserDTO[]> {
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

    const users = await UserModel.aggregate(pipeline);

    const mapped: UserDTO[] = users.map((u: any) => {
      const base: UserDTO = {
        id: u._id && typeof u._id === "object" && "toString" in u._id ? u._id.toString() : String(u._id ?? ""),
        SBU_ID: u.SBU_ID,
        name: u.name,
        email: u.email,
        picture: u.picture ?? "/images/default-avatar.png",
        role: u.role,
      };
      if (u.role === UserRole.Student && typeof u?.academicRecord === "object" && u?.academicRecord !== null) {
        // Only add academicRecord if present and is an object
        // @ts-ignore: Allow academicRecord for Student DTO
        base.academicRecord = u.academicRecord;
      }
      return base;
    });
    return mapped;

    /**
     * Get a student by ID and return as Student DTO
     */
    export async function getStudentById(id: string): Promise<UserDTO | null> {
      const user = await UserModel.findById(id)
        .populate({
          path: "academicRecord",
          populate: [
            { path: "programs" },
            { path: "plannedPrograms" },
            { path: "completedSemesters" },
            { path: "plannedSchedules" },
            { path: "accountHolds" },
            { path: "waivedTimeConflicts" },
            { path: "degreeRequirementWaivers" },
            { path: "auditLog" },
            { path: "programDeclarationRequests", populate: { path: "program" } },
          ],
        })
        .lean();
      if (!user) return null;
      if (
        user.role === UserRole.Student &&
        user &&
        "academicRecord" in user &&
        typeof (user as any).academicRecord === "object" &&
        (user as any).academicRecord !== null
      ) {
        // Only add academicRecord if present and is an object
        // @ts-ignore: Allow academicRecord for Student DTO
        return {
          id: user._id.toString(),
          SBU_ID: user.SBU_ID,
          name: user.name,
          email: user.email,
          picture: user.picture ?? "/images/default-avatar.png",
          role: user.role,
          academicRecord: (user as any).academicRecord,
        };
      }
      return {
        id: user._id.toString(),
        SBU_ID: user.SBU_ID,
        name: user.name,
        email: user.email,
        picture: user.picture ?? "/images/default-avatar.png",
        role: user.role,
      };
    }
  }

  export async function updateUser(id: string, updates: Partial<UserPersistence>): Promise<UserDTO | null> {
    const updated = await UserModel.findByIdAndUpdate(id, updates, { new: true }).lean();
    if (!updated) return null;
    return {
      id: updated._id.toString(),
      SBU_ID: updated.SBU_ID,
      name: updated.name,
      email: updated.email,
      picture: updated.picture ?? "/images/default-avatar.png",
      role: updated.role,
      ...(updated.role === UserRole.Instructor ? { schedules: {}, permissionRequests: [] } : {}),
      ...(updated.role === UserRole.AcademicAdvisor
        ? { level: "department", academicUnit: [""], permissionRequests: [] }
        : {}),
    };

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

    export async function findDepartmentAdvisors(programCode: string) {
      const advisors = await AcademicAdvisorModel.find({
        level: AdvisorLevel.Department,
        academicUnit: { $in: [programCode] },
      })
        .lean()
        .exec();
      return advisors.map((advisor: any) => ({
        ...advisor,
        _id: advisor._id?.toString() ?? "",
      }));
    }

    export async function findCollegeAdvisors(college: CollegeType) {
      const advisors = await AcademicAdvisorModel.find({
        level: AdvisorLevel.College,
        academicUnit: { $in: [college] },
      })
        .lean()
        .exec();
      return advisors.map((advisor: any) => ({
        ...advisor,
        _id: advisor._id?.toString() ?? "",
      }));
    }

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

    export async function assignToAllUsers<T extends keyof U, U extends BaseUser & Document>(
      model: Model<U>,
      field: T,
      value: U[T],
      userIds: U["_id"][],
    ): Promise<void> {
      if (userIds.length === 0) return;
      await model.updateMany({ _id: { $in: userIds } }, { $addToSet: { [field]: value } } as UpdateQuery<U>);
    }
  }
}
