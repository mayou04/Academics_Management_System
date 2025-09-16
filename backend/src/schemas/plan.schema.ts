import mongoose, { Schema } from "mongoose";
import { schemaOptions } from "@/schemas/common";

const PlanSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true, default: "My Plan" },
  semesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }],
  graduationTerm: { type: Number, ref: "Semester", required: true },
  workloadLimits: { type: Map, of: Number }, // Maps Semester ID to max credits
  desiredCourses: [{ type: String, ref: "Course" }],
  avoidedCourses: [{ type: String, ref: "Course" }],
}, schemaOptions);

export const Plan = mongoose.model("Plan", PlanSchema);