import type { Course } from "@app-types";
import { Term } from "@app-types/enums";
import type { Course } from "@/types/models.types";
import type { Term } from "@/types/enums";
import { Course as CourseModel } from "@/db/course.schema";
import { ServiceResponse } from "@/utils/serviceResponse";
// Multi-field search for course catalog
export async function searchCourses(filters: {
  subject?: string;
  courseNumber?: string;
  numberOperator?: string;
  description?: string;
  sbc?: string;
}): Promise<ServiceResponse<Course[]>> {
  const query: Record<string, unknown> = {};
  if (filters.subject) {
    query["department"] = { $regex: filters.subject, $options: "i" };
  }
  if (filters.courseNumber && filters.numberOperator) {
    const num = parseInt(filters.courseNumber);
    if (!isNaN(num)) {
      if (filters.numberOperator === "is") query["number"] = num;
      else if (filters.numberOperator === "gte") query["number"] = { $gte: num };
      else if (filters.numberOperator === "lte") query["number"] = { $lte: num };
      else if (filters.numberOperator === "contains") query["number"] = { $regex: filters.courseNumber };
    }
  }
  if (filters.description) {
    query["description"] = { $regex: filters.description, $options: "i" };
  }
  if (filters.sbc && filters.sbc !== "Any") {
    query["sbcs"] = filters.sbc;
  }
  const results = await CourseModel.find(query).lean();
  // Map MongoDB result to Course type, ensuring all required fields are present
  const mapped: Course[] = results.map((c: Record<string, unknown>) => ({
    id: c._id as string,
    department: c.department as string,
    number: c.number as number,
    credits: c.credits as number,
    requisite: c.requisite as import("@/requisites/requisite.types").Requisite,
    sbcs: c.sbcs as string[],
    name: c.name as string,
    description: c.description as string,
    antirequisites: (c.antirequisites as string) ?? "",
    prerequisites: (c.prerequisites as string) ?? "",
    corequisites: (c.corequisites as string) ?? "",
    advisoryPrerequisites: (c.advisoryPrerequisites as string) ?? "",
    term: c.term as string | undefined,
    subject: c.subject as string | undefined,
    offered: c.offered as string | undefined,
    crosslisted: c.crosslisted as string | undefined,
    repeatable: c.repeatable as string | undefined,
    grading: c.grading as string | undefined,
    notes: c.notes as string | undefined,
  }));
  return ServiceResponse.success("Courses found", mapped, 200);
}

export async function getCourse(id: string): Promise<Course> {
  console.log(id);
  return {} as Course;
}

export async function getAllCourses(): Promise<Course[]> {
  return [];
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
