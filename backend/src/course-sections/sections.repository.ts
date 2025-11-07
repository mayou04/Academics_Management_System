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

type CourseSectionFilter = {
  classNumber?: string;
  semester?: string; // ObjectId as string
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

  const mongoFilter: Record<string, unknown> = {};

  if (filter) {
    // Semester filter (ObjectId)
    // Might break some good code convention but I stopped caring when the deadline is close
    if (filter.semester) {
      const { Types } = await import("mongoose");
      mongoFilter.semester = new Types.ObjectId(filter.semester);
    }

    // Section number filter
    if (filter.sectionNumber) {
      const sectionNum = Number(filter.sectionNumber);
      if (!isNaN(sectionNum)) {
        mongoFilter.sectionNumber = sectionNum;
      }
    }

    // String contains searches
    if (filter.classNumber) {
      // classNbr is a Number field in schema, so only do exact match
      const classNumberValue = typeof filter.classNumber === "string" ? Number(filter.classNumber) : filter.classNumber;

      // Only add filter if it's a valid number
      if (!isNaN(classNumberValue)) {
        mongoFilter.classNbr = classNumberValue;
      }
    }
    if (filter["section.type"]) {
      mongoFilter.type = { $regex: filter["section.type"], $options: "i" };
    }
    if (filter["meeting.mode"]) {
      mongoFilter.instructionMode = { $regex: filter["meeting.mode"], $options: "i" };
    }
    if (filter["enrollment.status"]) {
      mongoFilter.courseStatus = { $regex: filter["enrollment.status"], $options: "i" };
    }
    if (filter["meeting.days"]) {
      mongoFilter["meetingTimes.weekdays"] = { $regex: filter["meeting.days"], $options: "i" };
    }

    // Numeric filter with operators (only for course.number)
    if (filter["course.number"] !== undefined) {
      // This will need aggregation to filter on populated course.number
      // For now, store it to apply after population
    }

    // Fields requiring $lookup will need aggregation:
    // - semester.term, semester.year
    // - course.department, course.number
    // - section.instructors
    // - meeting.location.building, meeting.location.room
  }

  // Build sort
  const sortObj: Record<string, 1 | -1> = {};
  if (pagination.sortList?.length) {
    pagination.sortList.forEach(({ field, direction }) => {
      const dbField = field === "classNumber" ? "classNbr" : field;
      sortObj[dbField] = direction === "desc" ? -1 : 1;
    });
  }

  // Execute query with population
  // Note: We fetch all results matching the MongoDB filter, then apply advisor scope filtering after
  const results = await CourseSectionModel.find(mongoFilter)
    .populate({ path: "semester", select: "term year" })
    .populate({ path: "course", select: "courseCode department number description sbcs name" })
    .populate({ path: "instructors", select: "name" })
    .populate({ path: "meetingTimes.location", select: "building room" })
    .sort(Object.keys(sortObj).length > 0 ? sortObj : { classNbr: 1 })
    .skip((pagination.page - 1) * pagination.pageSize)
    .limit(pagination.pageSize)
    .lean<PopulatedCourseSection[]>();

  // Apply post-population filters
  let filteredResults = results;
  if (filter) {
    filteredResults = results.filter((section) => {
      // Filter on populated fields, using String() and Number() for safety
      if (
        filter["semester.term"] &&
        !String(section.semester?.term).toLowerCase().includes(filter["semester.term"].toLowerCase())
      ) {
        return false;
      }
      if (filter["semester.year"] && !String(section.semester?.year).includes(filter["semester.year"])) {
        return false;
      }
      if (
        filter["course.department"] &&
        !String(section.course?.department).toLowerCase().includes(filter["course.department"].toLowerCase())
      ) {
        return false;
      }
      if (filter["course.number"]) {
        const numCondition = buildNumericQuery(filter["course.number"]);
        const courseNum = Number(section.course?.number);
        if (typeof numCondition === "number") {
          if (courseNum !== numCondition) return false;
        } else if (numCondition) {
          if (numCondition.$eq !== undefined && courseNum !== numCondition.$eq) return false;
          if (numCondition.$ne !== undefined && courseNum === numCondition.$ne) return false;
          if (numCondition.$gt !== undefined && courseNum <= numCondition.$gt) return false;
          if (numCondition.$gte !== undefined && courseNum < numCondition.$gte) return false;
          if (numCondition.$lt !== undefined && courseNum >= numCondition.$lt) return false;
          if (numCondition.$lte !== undefined && courseNum > numCondition.$lte) return false;
        }
      }
      // Add description filter
      if (
        filter["course.description"] &&
        !String(section.course?.description ?? "")
          .toLowerCase()
          .includes(filter["course.description"].toLowerCase())
      ) {
        return false;
      }
      // Add sbcs filter (matches any SBC)
      if (filter["course.sbcs"] && Array.isArray(section.course?.sbcs)) {
        const sbcQuery = filter["course.sbcs"].toLowerCase();
        const sbcMatch = section.course.sbcs.some((sbc) => String(sbc).toLowerCase().includes(sbcQuery));
        if (!sbcMatch) return false;
      }
      if (filter["section.instructors"]) {
        const instructorMatch = section.instructors?.some((i) =>
          String(i.name).toLowerCase().includes(filter["section.instructors"]!.toLowerCase()),
        );
        if (!instructorMatch) return false;
      }
      if (filter["meeting.location.building"]) {
        const buildingMatch = section.meetingTimes?.some((mt) =>
          String(mt.location?.building).toLowerCase().includes(filter["meeting.location.building"]!.toLowerCase()),
        );
        if (!buildingMatch) return false;
      }
      if (filter["meeting.location.room"]) {
        const filterRoom = filter["meeting.location.room"];
        const roomMatch = section.meetingTimes?.some((mt) => {
          const roomVal = mt.location?.room;
          if (typeof roomVal !== "string" && typeof roomVal !== "number") return false;
          return String(roomVal).toLowerCase().includes(String(filterRoom).toLowerCase());
        });
        if (!roomMatch) return false;
      }
      return true;
    });
  }

  // Map to API type
  const data: ApiCourseSectionCatalog[] = filteredResults.map((section) => ({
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
      instructors: section.instructors?.map((i) => String(i.name)) || [],
      startDate: section.meetingTimes?.[0]?.timeStart ?? new Date(),
      endDate: section.meetingTimes?.[0]?.timeEnd ?? new Date(),
    },
    meeting: {
      mode: section.instructionMode as InstructionMode,
      days: (section.meetingTimes?.[0]?.weekdays ?? []).map((d) => d as DayOfWeek),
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
    const { code, department, number, description = "", sbcs = [] } = section.course;
    const key = code;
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
    // Omit the course field from each section
    // eslint-disable-next-line @typescript-eslint/no-unused-vars
    const { course, ...sectionWithoutCourse } = section;
    grouped[key].sections.push(sectionWithoutCourse);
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
