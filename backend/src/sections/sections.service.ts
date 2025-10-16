import { StatusCodes } from "http-status-codes";
import { ServiceResponse } from "@/utils/serviceResponse";
import { CourseSection } from "@/db/course.schema";

export async function updateCapacity(id: number, capacity: number) {
  const result = await CourseSection.updateOne({ _id: id }, { $set: { capacity } }).exec();
  if (result.matchedCount === 0) {
    return ServiceResponse.failure(`CourseSection ${id} not found`, null, StatusCodes.NOT_FOUND);
  }
  return ServiceResponse.success("Capacity updated", { id, capacity }, StatusCodes.OK);
}
