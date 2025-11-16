import type {
  ApiCourseSectionCatalog,
  ApiCourseSectionCatalogGroupedByCourse,
  ApiCourseSectionRoster,
  PaginatedResult,
  QueryOptions,
  NumericFilter,
  User,
} from "@app-types";
import { Term, CourseSectionType, InstructionMode, DayOfWeek, CourseStatus, UserRole } from "@app-types/enums";
import { CourseSectionModel } from "@/db/course.schema";
import { buildNumericQuery } from "@/utils/queryBuilder";
import { filterCourseSectionsForAdvisor } from "@/utils/academicUnit.utils";
import { normalizeSectionNumber } from "@/import/import.service";

type CourseSectionFilter = {
  classNumber?: string;
  semester?: string; // ObjectId as string
  semesterId?: string | number; // Direct semesterId field filter
  sectionNumber?: string;
  "semester.term"?: string;
  "semester.year"?: string;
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
  classNbr: number;
  semester?: { term: string; year: number };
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
  user?: User,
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
        matchStage.classNbr = classNumberValue;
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

  // Stage 2: Lookup semester
  pipeline.push({
    $lookup: {
      from: "semesters",
      localField: "semester",
      foreignField: "_id",
      as: "semester",
    },
  });
  pipeline.push({ $unwind: { path: "$semester", preserveNullAndEmptyArrays: true } });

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
  pipeline.push({
    $group: {
      _id: "$_id",
      classNbr: { $first: "$classNbr" },
      semester: { $first: "$semester" },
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

  // Stage 4: Match on populated fields
  const populatedMatchStage: Record<string, unknown> = {};

  if (filter) {
    if (filter["semester.term"]) {
      populatedMatchStage["semester.term"] = { $regex: filter["semester.term"], $options: "i" };
    }
    if (filter["semester.year"]) {
      const yearNum = Number(filter["semester.year"]);
      if (!isNaN(yearNum)) {
        populatedMatchStage["semester.year"] = yearNum;
      }
    }
    if (filter["course.department"]) {
      populatedMatchStage["course.department"] = { $regex: filter["course.department"], $options: "i" };
    }
    if (filter["course.number"]) {
      const numCondition = buildNumericQuery(filter["course.number"]);
      if (typeof numCondition === "number") {
        populatedMatchStage["course.number"] = numCondition;
      } else if (numCondition) {
        populatedMatchStage["course.number"] = numCondition;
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
  const total = countResult.length > 0 ? countResult[0].total : 0;

  // Stage 6: Sort
  const sortObj: Record<string, 1 | -1> = {};
  if (pagination.sortList?.length) {
    pagination.sortList.forEach(({ field, direction }) => {
      const dbField = field === "classNumber" ? "classNbr" : field;
      sortObj[dbField] = direction === "desc" ? -1 : 1;
    });
  }
  pipeline.push({ $sort: Object.keys(sortObj).length > 0 ? sortObj : { classNbr: 1 } });

  // Stage 7: Pagination
  pipeline.push({ $skip: (pagination.page - 1) * pagination.pageSize });
  pipeline.push({ $limit: pagination.pageSize });

  // Execute aggregation
  const results = (await CourseSectionModel.aggregate(pipeline)) as PopulatedCourseSection[];

  // Map to API type
  const data: ApiCourseSectionCatalog[] = results.map((section: PopulatedCourseSection) => ({
    classNumber: Number(section.classNbr),
    semester: {
      term: section.semester?.term as Term,
      year: Number(section.semester?.year),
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
  }));

  // TP: Claude Sonnet 4 - Filter results based on academic advisor scope
  let finalData = data;
  if (user && user.role === UserRole.AcademicAdvisor) {
    const advisorLevel = user.level || "department";
    const advisorAcademicUnit = user.academicUnit || [];
    finalData = filterCourseSectionsForAdvisor(data, advisorLevel, advisorAcademicUnit);
  }

  return {
    data: finalData,
    total: finalData.length, // Update total to reflect filtered count
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: Math.ceil(finalData.length / pagination.pageSize),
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

  // Query using MongoDB $in operator for efficient batch lookup
  const sections = await CourseSectionModel.find({
    classNbr: { $in: classNumbers },
  })
    .populate("semester")
    .populate("course")
    .populate("meetingTimes.location") // Populate location references
    .lean<PopulatedCourseSection[]>();

  // Map to roster API format with enhanced details
  return sections.map(
    (section): ApiCourseSectionRoster => ({
      classNumber: section.classNbr,
      semester: {
        term: section.semester?.term as Term,
        year: Number(section.semester?.year),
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
        instructors: section.instructors?.map((i) => String(i.name)) || [],
      },
      meeting: {
        mode: section.instructionMode as InstructionMode,
        times:
          section.meetingTimes?.map((mt) => ({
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
        enrolled: Array.isArray(section.gradeEntries) ? section.gradeEntries.length : 0,
        waitlisted: Array.isArray(section.waitlist) ? section.waitlist.length : 0,
        waitlistCapacity: Number(section.waitlistCapacity) || 0,
        status: section.courseStatus as CourseStatus,
      },
    }),
  );
}

export async function getCourseSectionsGroupedByCourse(
  options: QueryOptions<CourseSectionFilter>,
  user?: User,
): Promise<PaginatedResult<ApiCourseSectionCatalogGroupedByCourse>> {
  // Get all matching sections (no pagination yet)
  const allSections = await getCourseSections(
    {
      ...options,
      pagination: { page: 1, pageSize: Number.MAX_SAFE_INTEGER },
    },
    user, // Pass user for filtering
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
    // Omit the course field from each section but keep classNumber
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { course, ...sectionWithoutCourse } = section;
    grouped[key].sections.push({
      ...sectionWithoutCourse,
      classNumber: section.classNumber, // Ensure classNumber is included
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
