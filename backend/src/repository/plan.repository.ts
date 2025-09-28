import type { Plan } from "@/types/models.types";

/**
 * Finds a single academic plan by its unique ID.
 * @param planId - The ID of the plan to fetch.
 * @returns A promise that resolves to the Plan object or null if not found.
 */
export async function findPlanById(planId: string): Promise<Plan | null> {
  // MongoDB findOne() logic here
  console.log(planId);
  return null;
}

/**
 * Finds all academic plans associated with a specific student.
 * @param studentId - The ID of the student whose plans are to be fetched.
 * @returns A promise that resolves to an array of the student's Plan objects.
 */
export async function findPlansByStudentId(studentId: string): Promise<Plan[]> {
  // MongoDB find() logic here
  console.log(studentId);
  return [];
}

/**
 * Creates a new academic plan document in the database.
 * @param planData - The plan object to be created.
 * @returns A promise that resolves to the newly created Plan object, including its database ID.
 */
export async function createPlan(planData: Omit<Plan, "id">): Promise<Plan> {
  // MongoDB insertOne() logic here
  console.log(planData);
  return {} as Plan;
}

/**
 * Updates an existing academic plan in the database.
 * @param planId - The ID of the plan to update.
 * @param updateData - An object containing the fields to be updated.
 * @returns A promise that resolves to the updated Plan object, or null if not found.
 */
export async function updatePlan(planId: string, updateData: Partial<Plan>): Promise<Plan | null> {
  // MongoDB findOneAndUpdate() logic here
  console.log(planId, updateData);
  return null;
}

/**
 * Deletes an academic plan from the database.
 * @param planId - The ID of the plan to delete.
 * @returns A promise that resolves to true if the deletion was successful, otherwise false.
 */
export async function deletePlan(planId: string): Promise<boolean> {
  // MongoDB deleteOne() logic here
  console.log(planId);
  return true;
}
