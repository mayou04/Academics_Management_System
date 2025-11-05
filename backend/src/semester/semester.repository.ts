import type { Semester } from "@app-types";
import dateService from "@/date/date.service";
import { SemesterModel } from "@/db/semester.schema";

export function toSemester(doc: Record<string, unknown> | null): Semester | null {
  if (!doc) return null;
  return {
    ...doc,
    _id: doc._id?.toString() ?? "",
  } as Semester;
}

export async function currentSemester(): Promise<Semester | null> {
  const [semester] = await SemesterModel.find({
    startDate: { $lte: dateService.now() },
    endDate: { $gte: dateService.now() },
  })
    .sort({ startDate: -1 })
    .lean();

  return toSemester(semester);
}
