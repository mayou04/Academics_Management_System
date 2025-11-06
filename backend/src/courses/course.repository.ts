import type { Course, PaginatedResult, QueryOptions } from "@app-types";
import { Term } from "@app-types/enums";
import { CourseModel } from "@/db/course.schema";
import { applyFilters } from "@/utils/queryBuilder";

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

export async function getCourses(options: QueryOptions<Partial<Course>>): Promise<PaginatedResult<Course>> {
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
export async function findCourseByCode(code: string, term?: string): Promise<Course | null> {
  const query: Record<string, unknown> = { courseCode: code };
  if (term) {
    // Case-insensitive search to handle both "Fall 2025" and "fall 2025"
    query.term = { $regex: new RegExp(`^${term}$`, "i") };
  }
  const result = await CourseModel.findOne(query).lean();
  return toCourse(result);
}

/**
 * Finds a course by code, or creates it if it does not exist.
 * Only use for courses imported from schedule data. (I guess, if have question, ask Wilson.)
 * Uses atomic upsert to prevent race condition duplicates.
 * @param code - Course code (e.g., "CSE214")
 * @param department - Department code (e.g., "CSE")
 * @param number - Course number (e.g., 214)
 * @param term - Term from semester.term (capitalized from DB: "Fall", "Spring", "Summer I", etc.)
 * @param year - Year from semester.year (e.g., 2025)
 * TP: Claude Sonnet 4.5
 */
export async function findOrCreateCourse(
  code: string,
  department: string,
  number: number,
  term: string,
  year: number,
): Promise<Course> {
  // Term is already capitalized from DB (e.g., "Fall", "Spring", "Summer I")
  // Build combined term string to match scraped course format: "Fall 2025", "Spring 2026"
  const combinedTerm = `${term} ${year}`;

  // Use the existing findCourseByCode function (which supports case-insensitive search)
  const existing = await findCourseByCode(code, combinedTerm);
  if (existing) return existing;

  // Use findOneAndUpdate with upsert to atomically create if not exists (prevents race condition)
  const result = await CourseModel.findOneAndUpdate(
    { courseCode: code, term: combinedTerm },
    {
      $setOnInsert: {
        courseCode: code,
        department,
        number,
        term: combinedTerm, // Store capitalized term: "Fall 2025"
        credits: 0,
        requisite: {},
        sbcs: [],
        name: `${code} [IMPORTED]`,
        description: "Imported from course section schedule",
      },
    },
    { upsert: true, new: true },
  ).lean();

  return toCourse(result) as Course;
}
