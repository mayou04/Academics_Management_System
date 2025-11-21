import { Schema, model } from "mongoose";

const PlanSchema = new Schema({
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  name: { type: String, required: true },
  semesters: [{ type: Schema.Types.ObjectId, ref: "StudentSemester" }], // Array of semesterId (number)
  graduationTerm: { type: Number, required: true }, // semestserID suffices
  workloadLimits: { type: Map, of: Number }, // Maps Semester ID to max credits
  desiredCourses: [{ type: String, ref: "Course" }],
  avoidedCourses: [{ type: String, ref: "Course" }],
});

export const PlanModel = model("Plan", PlanSchema);
