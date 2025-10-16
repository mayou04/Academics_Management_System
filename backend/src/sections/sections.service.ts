// For updaate Capacity of a course section
import { StatusCodes } from "http-status-codes";
import { ServiceResponse } from "@/utils/serviceResponse";
import { CourseSection } from "@/db/course.schema";
import { Types } from "mongoose";

export async function updateCapacity(id: string, capacity: number) {
  const result = await CourseSection.updateOne({ _id: new Types.ObjectId(id) }, { $set: { capacity } }).exec();
  if (result.matchedCount === 0) {
    return ServiceResponse.failure(`CourseSection ${id} not found`, null, StatusCodes.NOT_FOUND);
  }
  return ServiceResponse.success("Capacity updated", { id, capacity }, StatusCodes.OK);
}
