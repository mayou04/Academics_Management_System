import dateService from "@/date/date.service";
import { SemesterModel } from "@/db/semester.schema";
import { EnrollmentFormValues, Semester, SemesterZodSchema } from "@app-types";
import { EnrollmentDate } from "@app-types";

export function toSemester(doc: unknown): Semester | null {
  if (!doc) return null;

  // Use Zod's .safeParse to validate the data from the DB
  const result = SemesterZodSchema.safeParse(doc);

  if (!result.success) {
    // Log the error so you know your DB data doesn't match your Zod schema
    console.error("Zod Parse Error (toSemester):", result.error);
    return null;
  }

  return result.data;
}

export async function currentSemester(): Promise<Semester | null> {
  const [semester] = await SemesterModel.find({
    // semesterStart: { $lte: dateService.now() },
    semesterEnd: { $gte: dateService.now() },
  })
    .sort({ semesterEnd: -1 })
    .lean();

  return toSemester(semester);
}

export async function getSemesterById(semesterId: number): Promise<Semester | null> {
  const semester = await SemesterModel.findOne({ semesterId: semesterId }).lean();
  console.log("Fetched semester from DB:", semester);
  return toSemester(semester);
}

export const setEnrollmentDate = async (
  semesterId: number,
  enrollmentFormValues: EnrollmentFormValues,
): Promise<void> => {
  // Logic to set the enrollment date for the specified semester
  let semester = await SemesterModel.findOne({ semesterId: semesterId });

  if (!semester) {
    throw new Error("Semester not found");
  }

  // Look for the enrollment date entry for the semester
  semester.set("enrollmentDates", enrollmentFormValues.enrollmentDates);
  // Save the updated semester back to the database
  await semester.save();
};

export const getPreviousSemester = async (semesterId: number): Promise<Semester | null> => {
  // Find the semester with the next lower semesterId
  // Find the largest semesterId smaller than the given semesterId
  const previousSemester = await SemesterModel.findOne({ semesterId: { $lt: semesterId } })
    .sort({ semesterId: -1 })
    .lean();

  return toSemester(previousSemester);
};
