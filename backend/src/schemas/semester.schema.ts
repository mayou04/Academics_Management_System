import { Schema, model } from "mongoose";
import { schemaOptions } from "@/schemas/common";
import { Term } from "@/types/enums";

// PRIMARY INDEX: _id (Number) - Numeric semester ID (e.g., 202509 for Fall 2025)
// SECONDARY INDICES: (term, year), semesterStart, semesterEnd (for date-based queries)
const SemesterSchema = new Schema(
  {
    _id: { type: Number, alias: "id" }, // Using a numeric ID, e.g., 202509 for Fall 2025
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
  },
  { ...schemaOptions, _id: false },
);

export const Semester = model("Semester", SemesterSchema);
