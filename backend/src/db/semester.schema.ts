import { Schema, model } from "mongoose";

// PRIMARY INDEX: _id (Number) - Numeric semester ID (format: 1XXY)
// SECONDARY INDICES: semesterStart, semesterEnd (for date-based queries)
const SemesterSchema = new Schema(
  {
    semesterId: { type: Number, required: true }, // Format: XXXY (e.g., 1258 = Fall 2025)

    // Important dates
    majorMinorChangeStart: { type: Date, required: true },
    majorMinorChangeEnd: { type: Date, required: true },
    semesterStart: { type: Date, required: true },
    semesterEnd: { type: Date, required: true },
    courseWithdrawalEnd: { type: Date, required: true },
    waitlistProcessEnd: { type: Date, required: true },
    waitlistDate: { type: Date, required: true },
    GPNCSelectionEnd: { type: Date, required: true },
    lateRegistration: { type: Date, required: true },
    advancedRegistrationBegins: { type: Date, required: true },
    createdAt: { type: Date, required: false }, // for type safety
    updatedAt: { type: Date, required: false }, // for type safety
  },
  { timestamps: true },
);

export const SemesterModel = model("Semester", SemesterSchema);
