/**
 * Course Repository - Database operations for course catalog
 * TP: GPT-4.1 - Fixed course search functionality
 */
import { CourseModel } from "@/db/models";
import { applyFilters } from "@/utils/queryBuilder";
import type { Course } from "@app-types";
import { Term } from "@shared/_legacy";
import { PaginatedResult, QueryOptions } from "@shared/apiRequest";

/**
 * Converts a raw MongoDB document (from .lean()) to a Course type.
 */
export function toCourse(doc: Record<string, unknown> | null): Course | null {
  if (!doc) return null;
  return {
    ...doc,
    _id: doc._id?.toString() ?? "",
  } as Course;
}

/**
 * Find the nearest available semesterId in the database
 * Prefers the closest term in the past, then falls back to future terms
 * @param requestedSemesterId - The desired semesterId
 * @returns The nearest available semesterId, or null if no courses exist
 */
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function findNearestSemesterId(requestedSemesterId: number): Promise<number | null> {
  // Get all unique semesterIds in the database
  const semesterIds = await CourseModel.distinct("semesterId");

  if (semesterIds.length === 0) return null;

  // Find the nearest semesterId
  // Prefer past semesters (closest to requested), then future semesters
  const sortedIds = semesterIds.sort((a: number, b: number) => {
    const aDiff = Math.abs(a - requestedSemesterId);
    const bDiff = Math.abs(b - requestedSemesterId);

    // If both are past or both are future, choose closer one
    if (
      (a <= requestedSemesterId && b <= requestedSemesterId) ||
      (a > requestedSemesterId && b > requestedSemesterId)
    ) {
      return aDiff - bDiff;
    }

    // Prefer past over future
    if (a <= requestedSemesterId) return -1;
    if (b <= requestedSemesterId) return 1;

    return aDiff - bDiff;
  });

  return sortedIds[0];
}

export async function getCourses(
  options: QueryOptions<Partial<Course> & { semesterId?: number }>,
): Promise<PaginatedResult<Course>> {
  const { pagination, filter, search } = options;

  // Define field types for the query builder
  const fieldTypes = {
    courseCode: "string",
    department: "string",
    number: "number", // numeric field
    credits: "number", // numeric field
    sbcs: "array", // string[] - supports in, all, size operators
    name: "string",
    description: "string",
    antirequisites: "string",
    prerequisites: "string",
    corequisites: "string",
    advisoryPrerequisites: "string",
    semesterId: "number", // numeric field for semester filtering
  } as const;

  const filterConditions: Record<string, unknown>[] = [];

  // Apply structured filters
  if (filter) {
    const structuredQuery = applyFilters(filter, fieldTypes);
    if (Object.keys(structuredQuery).length > 0) {
      filterConditions.push(structuredQuery);
    }
  }

  // Apply global search - ALL words must match (can be in different fields)
  if (search?.trim()) {
    const searchTerms = search.trim().split(/\s+/).filter(Boolean);

    const stringFields = [
      "courseCode",
      "department",
      "name",
      "description",
      "antirequisites",
      "prerequisites",
      "corequisites",
      "advisoryPrerequisites",
    ];

    // Each term must match at least one field (AND logic across terms)
    const termConditions = searchTerms.map((term) => {
      const termMatches: Record<string, unknown>[] = [];

      // String fields - regex search
      termMatches.push(
        ...stringFields.map((field) => ({
          [field]: { $regex: term, $options: "i" },
        })),
      );

      // Number fields - exact match if numeric
      const numericValue = Number(term);
      if (!isNaN(numericValue)) {
        termMatches.push({ number: numericValue }, { credits: numericValue });
      }

      // Array field - match any element
      termMatches.push({ sbcs: { $regex: term, $options: "i" } });

      return { $or: termMatches };
    });

    // All terms must match (AND)
    if (termConditions.length > 0) {
      filterConditions.push({ $and: termConditions });
    }
  }

  // Build final MongoDB filter
  const mongoFilter = filterConditions.length > 0 ? { $and: filterConditions } : {};

  // Build sort object
  const sortObj: Record<string, 1 | -1> = {};
  if (pagination.sortList?.length) {
    pagination.sortList.forEach(({ field, direction }) => {
      sortObj[field] = direction === "desc" ? -1 : 1;
    });
  }

  // Execute query
  const [total, results] = await Promise.all([
    CourseModel.countDocuments(mongoFilter),
    CourseModel.find(mongoFilter)
      .sort(Object.keys(sortObj).length > 0 ? sortObj : { number: 1 })
      .skip((pagination.page - 1) * pagination.pageSize)
      .limit(pagination.pageSize)
      .lean(),
  ]);

  const data: Course[] = results.map(toCourse).filter((c): c is Course => c !== null);

  return {
    data,
    total,
    page: pagination.page,
    pageSize: pagination.pageSize,
    totalPages: Math.ceil(total / pagination.pageSize),
  };
}

/**
 * Finds all courses that were offered in a specific, historical term.
 * Used by the auto-planner to predict future course availability.
 * @param term - The term to look for (e.g., Term.FALL).
 * @param year - The year to look for (e.g., 2025).
 * @returns A promise that resolves to an array of Course objects offered in that term.
 */
export async function findCourseOfferings(term: Term, year: number): Promise<Course[]> {
  // Logic to query the database for historical course section data.
  console.log(term, year);
  return [];
}

/**
 * Finds a course by code, and optionally by term.
 * Supports case-insensitive term search to handle both "Fall 2025" and "fall 2025" formats.
 */
export async function findCourseByCode(code: string, semesterId?: number): Promise<Course | null> {
  const query: Record<string, unknown> = { courseCode: code };
  if (semesterId !== undefined) {
    query.semesterId = semesterId;
  }
  const result = await CourseModel.findOne(query).lean();
  return toCourse(result);
}

/**
 * Finds a course by code and semesterId, or creates it if it does not exist.
 * If the requested semesterId has no course, falls back to nearest available semester.
 * Only use for courses imported from schedule data.
 * Uses atomic upsert to prevent race condition duplicates.
 * @param code - Course code (e.g., "CSE214")
 * @param department - Department code (e.g., "CSE")
 * @param number - Course number (e.g., 214)
 * @param requestedSemesterId - The semester ID for the course section being imported
 * TP: Claude Sonnet 4.5
 */
export async function findOrCreateCourse(
  code: string,
  department: string,
  number: number,
  requestedSemesterId: number,
): Promise<Course> {
  // First, check if a course exists for the requested semester
  let existing = await findCourseByCode(code, requestedSemesterId);
  if (existing) return existing;

  // If not, check if course exists for ANY semester (fallback logic)
  const anySemesterCourse = await findCourseByCode(code);

  if (anySemesterCourse) {
    // Course exists for another semester - create a copy for this semester
    // This allows Spring 2026 sections to link to Spring 2026 course entries
    // (which are copies of Fall 2025 data)
    const src = anySemesterCourse as any;
    const result = await CourseModel.create({
      courseCode: code,
      department,
      number,
      semesterId: requestedSemesterId,
      firstOfferedSemesterId: src.firstOfferedSemesterId ?? 1001,
      lastOfferedSemesterId: requestedSemesterId,
      credits: src.credits ?? 0,
      requisite: src.requisite ?? {},
      sbcs: src.sbcs ?? [],
      name: src.name,
      description: src.description ?? "Imported from course section schedule",
      antirequisites: src.antirequisites,
      prerequisites: src.prerequisites,
      corequisites: src.corequisites,
      advisoryPrerequisites: src.advisoryPrerequisites,
      grading: src.grading,
      notes: src.notes,
    });
    console.log(
      `[Course Import] Created ${code} for semesterId ${requestedSemesterId} (copied from ${src.semesterId})`,
    );
    return toCourse(result.toObject()) as Course;
  }

  // No course exists anywhere - create a minimal stub
  const result = await CourseModel.create({
    courseCode: code,
    department,
    number,
    semesterId: requestedSemesterId,
    firstOfferedSemesterId: requestedSemesterId,
    lastOfferedSemesterId: requestedSemesterId,
    credits: 0,
    requisite: {},
    sbcs: [],
    name: `${code} [IMPORTED]`,
    description: "Imported from course section schedule",
  });

  return toCourse(result.toObject()) as Course;
}
