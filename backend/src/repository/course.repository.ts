import type { Course } from "@/types/models.types";
import type { Term } from "@/types/enums";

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
