import { Standing } from "@shared/academic";
import { Schema, model } from "mongoose";

const EnrollmentDateSchema = new Schema(
  {
    standing: { type: String, enum: Object.values(Standing), required: true },
    priorityCreditThreshold: { type: Number, required: true },
    highPriorityWindow: {
      startDate: { type: Date },
      endDate: { type: Date },
    },
    lowPriorityWindow: {
      startDate: { type: Date },
      endDate: { type: Date },
    },
  },
  { _id: false },
);

const SemesterSchema = new Schema({
  semesterId: { type: Number, required: true, unique: true }, // Format: XXXY (e.g., 1258 = Fall 2025)

  // Important dates
  majorMinorChangeStart: { type: Date, required: true },
  majorMinorChangeEnd: { type: Date, required: true },
  // semesterStart: { type: Date, required: true },
  semesterEnd: { type: Date, required: true },
  courseWithdrawalEnd: { type: Date, required: true }, // Last day to withdraw from courses (no drops/withdrawals after this)
  waitlistDate: { type: Date, required: true }, // Last day students can be added to a waitlist
  waitlistProcessEnd: { type: Date, required: true }, // Last day to be enrolled from waitlist
  GPNCSelectionEnd: { type: Date, required: true },
  // lateRegistration: { type: Date, required: true }, // Last day to add/drop without withdrawal (after this, drops become withdrawals)
  advancedRegistrationBegins: { type: Date, required: true },
  enrollmentDates: { type: [EnrollmentDateSchema], default: [] },
});

export const SemesterModel = model("Semester", SemesterSchema);
