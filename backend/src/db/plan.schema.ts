import mongoose, { Schema } from "mongoose";

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: student (for user's plans), graduationTerm (for term-based queries)
// TODO: semesters should really be a reference to an array of studentSemesters not Semester
const PlanSchema = new Schema(
  {
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    name: { type: String, required: true, default: "My Plan" },
    semesters: [{ type: Number }], // Array of semesterId (number)
    graduationTerm: { type: Number, ref: "Semester", required: true },
    workloadLimits: { type: Map, of: Number }, // Maps Semester ID to max credits
    desiredCourses: [{ type: String, ref: "Course" }],
    avoidedCourses: [{ type: String, ref: "Course" }],
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

export const PlanModel = mongoose.model("Plan", PlanSchema);
