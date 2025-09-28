import { Schema, model } from "mongoose";
import { schemaOptions } from "@/schemas/common";

// PRIMARY INDEX: _id (String) - Unique group name (e.g., "APPROVED_NATURAL_SCIENCES")
// SECONDARY INDICES: courseIds (for course membership queries)
const CourseGroupSchema = new Schema(
  {
    _id: { type: String, alias: "id" }, // The unique name of the group, e.g., "APPROVED_NATURAL_SCIENCES"
    description: { type: String, required: true },
    courseIds: [{ type: String, ref: "Course" }],
  },
  { ...schemaOptions, _id: false },
);

export const CourseGroup = model("CourseGroup", CourseGroupSchema);
