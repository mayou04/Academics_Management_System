/**
 * Course Sections Repository - Database operations for class schedules
 * TP: GPT-4.1 - Fixed class search functionality
 */
import type {
  ApiCourseSectionCatalog,
  ApiCourseSectionCatalogGroupedByCourse,
  ApiCourseSectionRoster,
  User,
} from "@app-types";
import { CourseSectionModel } from "@/db/models";
import { filterCourseSectionsForAdvisor } from "@/utils/academicUnit.utils";
import { normalizeSectionNumber } from "@/import/import.service";
import { parseSemesterId } from "@/utils/semester.utils";

import { Term } from "@shared/_legacy";
import { CourseSectionType, InstructionMode, DayOfWeek, CourseStatus } from "@shared/course";
import { UserRole } from "@shared/user";
import { PaginatedResult, QueryOptions, NumericFilter } from "@shared/apiRequest";

type CourseSectionFilter = {
  classNumber?: string;
  semesterId?: string | number; // Direct semesterId field filter
  sectionNumber?: string;
  "course.code"?: string;
  "course.department"?: string;
  "course.number"?: NumericFilter;
  "course.description"?: string;
  "course.sbcs"?: string;
  "section.type"?: string;
  "section.instructors"?: string;
  "meeting.mode"?: string;
  "meeting.days"?: string;
  "meeting.location.building"?: string;
  "meeting.location.room"?: string;
  "enrollment.status"?: string;
};

// Type for populated fields after .populate().lean()
type PopulatedCourseSection = {
  classNumber: number;
  semesterId?: number;
  semester?: { term: string; year: number }; // Keep for functions that still populate semester
  course?: {
    courseCode: string;
    department: string;
    number: number;
    description?: string;
    sbcs?: string[];
    name: string;
    credits?: number;
  };
  type: string;
  sectionNumber?: number;
  instructors?: { name: string }[];
  meetingTimes?: {
    weekdays?: string[];
    timeStart?: Date;
    timeEnd?: Date;
    location?: { building?: string; room?: string };
  }[];
  instructionMode?: string;
  courseStatus?: string;
  capacity?: number;
  gradeEntries?: unknown[];
  waitlist?: unknown[];
  waitlistCapacity?: number;
};

export async function getCourseSections(
  options: QueryOptions<CourseSectionFilter>,
  user?: User, // When provided, applies advisor scope filtering (for roster search mode)
): Promise<PaginatedResult<ApiCourseSectionCatalog>> {
  const { pagination, filter } = options;

  // Build aggregation pipeline for filtering on populated fields
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const pipeline: any[] = [];

  // Stage 1: Match on direct fields (non-populated)
  const matchStage: Record<string, unknown> = {};

  if (filter) {
    if (filter.semesterId) {
      const semesterIdValue = typeof filter.semesterId === "string" ? Number(filter.semesterId) : filter.semesterId;
      if (!isNaN(semesterIdValue)) {
        matchStage.semesterId = semesterIdValue;
      }
    }
    if (filter.classNumber) {
      const classNumberValue = typeof filter.classNumber === "string" ? Number(filter.classNumber) : filter.classNumber;
      if (!isNaN(classNumberValue)) {
        matchStage.classNumber = classNumberValue;
      }
    }
    if (filter.sectionNumber) {
      // Normalize section number to ensure consistent matching (e.g., "1" -> "01")
      matchStage.sectionNumber = normalizeSectionNumber(filter.sectionNumber);
    }
    if (filter["section.type"]) {
      matchStage.type = { $regex: filter["section.type"], $options: "i" };
    }
    if (filter["meeting.mode"]) {
      matchStage.instructionMode = { $regex: filter["meeting.mode"], $options: "i" };
    }
    if (filter["enrollment.status"]) {
      matchStage.courseStatus = { $regex: filter["enrollment.status"], $options: "i" };
    }
    if (filter["meeting.days"]) {
      matchStage["meetingTimes.weekdays"] = { $regex: filter["meeting.days"], $options: "i" };
    }
  }

  if (Object.keys(matchStage).length > 0) {
    pipeline.push({ $match: matchStage });
  }

  // Removed semester $lookup and $unwind. Only filter by semesterId field.

  // Stage 3: Lookup course
  pipeline.push({
    $lookup: {
      from: "courses",
      localField: "course",
      foreignField: "_id",
      as: "course",
    },
  });
  pipeline.push({ $unwind: { path: "$course", preserveNullAndEmptyArrays: true } });

  // Stage 3.5: Lookup instructors
  pipeline.push({
    $lookup: {
      from: "users",
      localField: "instructors",
      foreignField: "_id",
      as: "instructors",
    },
  });

  // Stage 3.6: Lookup meeting locations
  pipeline.push({
    $unwind: { path: "$meetingTimes", preserveNullAndEmptyArrays: true },
  });
  pipeline.push({
    $lookup: {
      from: "locations",
      localField: "meetingTimes.location",
      foreignField: "_id",
      as: "meetingTimes.location",
    },
  });
  pipeline.push({
    $unwind: { path: "$meetingTimes.location", preserveNullAndEmptyArrays: true },
  });

  // Stage 3.7: Match on location fields BEFORE grouping (while data is unwound)
  const locationMatchStage: Record<string, unknown> = {};
  if (filter) {
    if (filter["meeting.location.building"]) {
      locationMatchStage["meetingTimes.location.building"] = {
        $regex: filter["meeting.location.building"],
        $options: "i",
      };
    }
    if (filter["meeting.location.room"]) {
      locationMatchStage["meetingTimes.location.room"] = {
        $regex: String(filter["meeting.location.room"]),
        $options: "i",
      };
    }
  }
  if (Object.keys(locationMatchStage).length > 0) {
    pipeline.push({ $match: locationMatchStage });
  }

  pipeline.push({
    $group: {
      _id: "$_id",
      originalId: { $first: "$_id" },
      classNumber: { $first: "$classNumber" },
      semesterId: { $first: "$semesterId" },
      course: { $first: "$course" },
      sectionNumber: { $first: "$sectionNumber" },
      type: { $first: "$type" },
      instructionMode: { $first: "$instructionMode" },
      courseStatus: { $first: "$courseStatus" },
      waitlist: { $first: "$waitlist" },
      waitlistCapacity: { $first: "$waitlistCapacity" },
      capacity: { $first: "$capacity" },
      instructors: { $first: "$instructors" },
      meetingTimes: {
        $push: {
          timeStart: "$meetingTimes.timeStart",
          timeEnd: "$meetingTimes.timeEnd",
          weekdays: "$meetingTimes.weekdays",
          location: "$meetingTimes.location",
        },
      },
    },
  });

  // Lookup enrolled count to calculate accurate status
  pipeline.push({
    $lookup: {
      from: "studentsemesterentries",
      let: { sectionId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [{ $eq: ["$courseSection", "$$sectionId"] }, { $eq: ["$status", "Enrolled"] }],
            },
          },
        },
        { $count: "count" },
      ],
      as: "enrolledCountLookup",
    },
  });

  // Lookup waitlisted count to calculate accurate status
  pipeline.push({
    $lookup: {
      from: "studentsemesterentries",
      let: { sectionId: "$_id" },
      pipeline: [
        {
          $match: {
            $expr: {
              $and: [{ $eq: ["$courseSection", "$$sectionId"] }, { $eq: ["$status", "Waitlisted"] }],
            },
          },
        },
        { $count: "count" },
      ],
      as: "waitlistedCountLookup",
    },
  });

  // Add computed status field based on actual enrollment counts from database
  pipeline.push({
    $addFields: {
      courseStatus: {
        $cond: {
          if: { $lt: [{ $ifNull: [{ $arrayElemAt: ["$enrolledCountLookup.count", 0] }, 0] }, "$capacity"] },
          then: "open",
          else: {
            $cond: {
              if: {
                $lt: [{ $ifNull: [{ $arrayElemAt: ["$waitlistedCountLookup.count", 0] }, 0] }, "$waitlistCapacity"],
              },
              then: "waitlist",
              else: "closed",
            },
          },
        },
      },
    },
  });

  // Stage 4: Match on populated course and section fields (after lookup)
  const populatedMatchStage: Record<string, unknown> = {};

  if (filter) {
    if (filter["course.department"]) {
      populatedMatchStage["course.department"] = { $regex: filter["course.department"], $options: "i" };
    }
    if (filter["section.instructors"]) {
      populatedMatchStage["instructors.name"] = { $regex: filter["section.instructors"], $options: "i" };
    }
    if (filter["course.number"]) {
      const courseNumber = filter["course.number"];
      if (typeof courseNumber === "string") {
        const num = Number(courseNumber);
        if (!isNaN(num)) {
          populatedMatchStage["course.number"] = num;
        }
      } else if (typeof courseNumber === "number") {
        populatedMatchStage["course.number"] = courseNumber;
      } else if (courseNumber && typeof courseNumber === "object") {
        // Handle NumericFilter object like { eq: 214 } or { gte: 200, lte: 300 }
        const filterObj = courseNumber as Record<string, unknown>;
        if (filterObj.eq !== undefined) {
          populatedMatchStage["course.number"] = Number(filterObj.eq);
        } else if (
          filterObj.gte !== undefined ||
          filterObj.lte !== undefined ||
          filterObj.gt !== undefined ||
          filterObj.lt !== undefined
        ) {
          const mongoQuery: Record<string, number> = {};
          if (filterObj.gte !== undefined) mongoQuery.$gte = Number(filterObj.gte);
          if (filterObj.lte !== undefined) mongoQuery.$lte = Number(filterObj.lte);
          if (filterObj.gt !== undefined) mongoQuery.$gt = Number(filterObj.gt);
          if (filterObj.lt !== undefined) mongoQuery.$lt = Number(filterObj.lt);
          populatedMatchStage["course.number"] = mongoQuery;
        }
      }
    }
    if (filter["course.description"]) {
      populatedMatchStage["course.description"] = { $regex: filter["course.description"], $options: "i" };
    }
    if (filter["course.sbcs"]) {
      populatedMatchStage["course.sbcs"] = { $regex: filter["course.sbcs"], $options: "i" };
    }
  }

  if (Object.keys(populatedMatchStage).length > 0) {
    pipeline.push({ $match: populatedMatchStage });
  }

  // Stage 5: Count total documents matching filters
  const countPipeline = [...pipeline, { $count: "total" }];
  const countResult = await CourseSectionModel.aggregate(countPipeline);
  const totalCount = countResult.length > 0 ? countResult[0].total : 0;

  // Stage 6: Sort
  const sortObj: Record<string, 1 | -1> = {};
  if (pagination.sortList?.length) {
    pagination.sortList.forEach(({ field, direction }) => {
      const dbField = field;
      sortObj[dbField] = direction === "desc" ? -1 : 1;
    });
  }
  // Default sort: by department, then course number, then section number
  const defaultSort =
    Object.keys(sortObj).length > 0 ? sortObj : { "course.department": 1, "course.number": 1, sectionNumber: 1 };
  pipeline.push({ $sort: defaultSort });

  // Stage 7: Pagination
  pipeline.push({ $skip: (pagination.page - 1) * pagination.pageSize });
  pipeline.push({ $limit: pagination.pageSize });

  // Execute aggregation
  const results = (await CourseSectionModel.aggregate(pipeline)) as PopulatedCourseSection[];

  // Map to API type
  const data: ApiCourseSectionCatalog[] = results.map((section: PopulatedCourseSection) => {
    const { year, term } = section.semesterId ? parseSemesterId(section.semesterId) : { year: 0, term: Term.FALL };
    return {
      classNumber: Number(section.classNumber),
      semester: {
        term: term,
        year: year,
      },
      course: {
        code: String(section.course?.courseCode),
        department: String(section.course?.department),
        number: Number(section.course?.number),
        description: section.course?.description ?? "",
        sbcs: section.course?.sbcs ?? [],
        name: String(section.course?.name),
      },
      section: {
        code: `${String(section.sectionNumber).padStart(2, "0")}`,
        type: section.type as CourseSectionType,
        instructors: section.instructors?.map((i: { name: string }) => String(i.name)) || [],
        startDate: section.meetingTimes?.[0]?.timeStart ?? new Date(),
        endDate: section.meetingTimes?.[0]?.timeEnd ?? new Date(),
      },
      meeting: {
        mode: section.instructionMode as InstructionMode,
        days: (section.meetingTimes?.[0]?.weekdays ?? []).map((d: string) => d as DayOfWeek),
        startTime: section.meetingTimes?.[0]?.timeStart ?? new Date(),
        endTime: section.meetingTimes?.[0]?.timeEnd ?? new Date(),
        location: {
          building: String(section.meetingTimes?.[0]?.location?.building),
          room: String(section.meetingTimes?.[0]?.location?.room),
        },
      },
      enrollment: {
        status: section.courseStatus as CourseStatus,
        waitlistCount: Array.isArray(section.waitlist) ? section.waitlist.length : 0,
        waitlistCapacity: Number(section.waitlistCapacity),
      },
    };
  });

  // TP: Claude Sonnet 4.5
  //  Filter results based on academic advisor scope when user is provided
  // Scope filtering is conditional:
  // - Class Search: no user passed, no filtering (all courses visible)
  // - Roster search: user passed, filtering applied (only in-scope sections visible)
  let finalData = data;
  if (user && user.role === UserRole.AcademicAdvisor) {
    const advisorLevel = user.level || "department";
    const advisorAcademicUnit = user.academicUnit || [];
    finalData = filterCourseSectionsForAdvisor(data, advisorLevel, advisorAcademicUnit);
  }

  return {
    data: finalData,
    total: totalCount, // Use the count from aggregation pipeline (pre-filtering)
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: Math.ceil(totalCount / pagination.pageSize),
  };
}

/**
 * Get multiple course sections by their class numbers in a single query
 * Returns roster-specific format with enrollment details
 * Used by instructors/registrars/advisors to load their class lists efficiently
 */
export async function getCourseSectionsByClassNumbers(classNumbers: number[]): Promise<ApiCourseSectionRoster[]> {
  if (classNumbers.length === 0) {
    return [];
  }

  const sections = await CourseSectionModel.aggregate([
    {
      $match: {
        classNumber: { $in: classNumbers },
      },
    },
    {
      $lookup: {
        from: "courses",
        localField: "course",
        foreignField: "_id",
        as: "course",
      },
    },
    { $unwind: { path: "$course", preserveNullAndEmptyArrays: true } },
    {
      $lookup: {
        from: "users",
        localField: "instructors",
        foreignField: "_id",
        as: "instructors",
      },
    },
    {
      $unwind: { path: "$meetingTimes", preserveNullAndEmptyArrays: true },
    },
    {
      $lookup: {
        from: "locations",
        localField: "meetingTimes.location",
        foreignField: "_id",
        as: "meetingTimes.location",
      },
    },
    {
      $unwind: { path: "$meetingTimes.location", preserveNullAndEmptyArrays: true },
    },
    {
      $group: {
        _id: "$_id",
        classNumber: { $first: "$classNumber" },
        semesterId: { $first: "$semesterId" },
        course: { $first: "$course" },
        sectionNumber: { $first: "$sectionNumber" },
        type: { $first: "$type" },
        instructionMode: { $first: "$instructionMode" },
        courseStatus: { $first: "$courseStatus" },
        capacity: { $first: "$capacity" },
        waitlist: { $first: "$waitlist" },
        waitlistCapacity: { $first: "$waitlistCapacity" },
        instructors: { $first: "$instructors" },
        meetingTimes: {
          $push: {
            timeStart: "$meetingTimes.timeStart",
            timeEnd: "$meetingTimes.timeEnd",
            weekdays: "$meetingTimes.weekdays",
            location: "$meetingTimes.location",
          },
        },
      },
    },
    {
      // Lookup enrolled count from StudentSemesterEntry
      $lookup: {
        from: "studentsemesterentries",
        let: { sectionId: "$_id" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [{ $eq: ["$courseSection", "$$sectionId"] }, { $eq: ["$status", "Enrolled"] }],
              },
            },
          },
          { $count: "count" },
        ],
        as: "enrolledCountLookup",
      },
    },
    {
      $addFields: {
        enrolledCount: { $ifNull: [{ $arrayElemAt: ["$enrolledCountLookup.count", 0] }, 0] },
      },
    },
  ]);

  // Map to roster API format with enhanced details
  return sections.map((section): ApiCourseSectionRoster => {
    // Convert semesterId to term and year
    const { year, term } = section.semesterId ? parseSemesterId(section.semesterId) : { year: 0, term: Term.FALL };

    return {
      classNumber: section.classNumber,
      semester: {
        term: term,
        year: year,
      },
      course: {
        code: String(section.course?.courseCode),
        department: String(section.course?.department),
        number: Number(section.course?.number),
        name: String(section.course?.name),
        credits: Number(section.course?.credits) || 3,
      },
      section: {
        code: `${String(section.sectionNumber).padStart(2, "0")}`,
        type: section.type as CourseSectionType,
        number: Number(section.sectionNumber),
        instructors: section.instructors?.map((i: { name: string }) => String(i.name)) || [],
      },
      meeting: {
        mode: section.instructionMode as InstructionMode,
        times:
          section.meetingTimes?.map((mt: { weekdays?: string[]; timeStart?: Date; timeEnd?: Date }) => ({
            days: (mt.weekdays ?? []) as DayOfWeek[],
            startTime: mt.timeStart ?? new Date(0),
            endTime: mt.timeEnd ?? new Date(0),
          })) || [],
        location: {
          building: String(section.meetingTimes?.[0]?.location?.building ?? ""),
          room: String(section.meetingTimes?.[0]?.location?.room ?? ""),
        },
      },
      enrollment: {
        capacity: Number(section.capacity) || 0,
        enrolled: section.enrolledCount || 0,
        waitlisted: Array.isArray(section.waitlist) ? section.waitlist.length : 0,
        waitlistCapacity: Number(section.waitlistCapacity) || 0,
        status: section.courseStatus as CourseStatus,
      },
    };
  });
}

export async function getCourseSectionsGroupedByCourse(
  options: QueryOptions<CourseSectionFilter>,
  user?: User, // When provided, applies advisor scope filtering (for roster search mode)
): Promise<PaginatedResult<ApiCourseSectionCatalogGroupedByCourse>> {
  // Get all matching sections (no pagination yet)
  const allSections = await getCourseSections(
    {
      ...options,
      pagination: { page: 1, pageSize: Number.MAX_SAFE_INTEGER },
    },
    user, // Pass user for conditional filtering
  );

  // Group sections by course code
  const grouped: Record<string, ApiCourseSectionCatalogGroupedByCourse> = {};
  type SectionWithMeta = (typeof allSections.data)[number] & {
    course: {
      code: string;
      department: string;
      number: number;
      description?: string;
      sbcs?: string[];
    };
  };
  for (const section of allSections.data as SectionWithMeta[]) {
    // Defensive: fallback if course or code is missing
    const courseObj = section.course || {};
    const code = courseObj.code || `${courseObj.department || "UNKNOWN"}${courseObj.number || ""}`;
    const department = courseObj.department || "UNKNOWN";
    const number = courseObj.number || 0;
    const description = courseObj.description || "";
    const sbcs = courseObj.sbcs || [];
    const key = code || "UNKNOWN";
    if (!grouped[key]) {
      grouped[key] = {
        courseCode: code,
        department,
        number,
        description,
        sbcs,
        sections: [],
      };
    }
    // Omit the course field from each section, explicitly preserve classNumber
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { course, classNumber, ...sectionWithoutCourse } = section;
    grouped[key].sections.push({
      classNumber: classNumber, // Explicitly add classNumber to ensure it's preserved
      ...sectionWithoutCourse,
    });
  }

  // Paginate grouped courses
  const groupedArray = Object.values(grouped);
  const { page = 1, pageSize = 50 } = options.pagination || {};
  const start = (page - 1) * pageSize;
  const end = start + pageSize;
  const pagedGroupedArray = groupedArray.slice(start, end);

  return {
    data: pagedGroupedArray,
    total: groupedArray.length,
    page,
    pageSize,
    totalPages: Math.ceil(groupedArray.length / pageSize),
  };
}
