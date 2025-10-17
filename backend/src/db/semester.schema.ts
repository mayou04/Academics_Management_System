import { Schema, model } from "mongoose";
import { Term } from "@app-types/enums";

// PRIMARY INDEX: _id (Number) - Numeric semester ID (e.g., 202509 for Fall 2025)
// SECONDARY INDICES: (term, year), semesterStart, semesterEnd (for date-based queries)
const SemesterSchema = new Schema(
  {
    sem_id: { type: Number, required: true }, // Using a numeric ID, e.g., 202509 for Fall 2025
    term: { type: String, enum: Object.values(Term), required: true },
    year: { type: Number, required: true },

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
