import { currentSemester } from "@/semester/semester.repository";
import dateService from "@/date/date.service";

/**
 * Check if current date is within the declaration period for a term
 *
 * For now, this is a placeholder that always returns true.
 * TODO: Implement actual academic calendar checks based on:
 * - University academic calendar dates
 * - Declaration windows for each term (e.g., 2 weeks before term starts)
 * - Special dates/blackout periods
 */
export async function isWithinDeclarationPeriod(): Promise<{ valid: boolean; message?: string }> {
  // Get the semester details
  const semester = await currentSemester();

  if (!semester) {
    return { valid: false, message: "No active semester found." };
  }

  if (
    semester.majorMinorChangeStart.getTime() <= dateService.now().getTime() &&
    semester.majorMinorChangeEnd.getTime() >= dateService.now().getTime()
  ) {
    return { valid: true };
  }

  return {
    valid: false,
    message: `Program declarations are only allowed between ${semester.majorMinorChangeStart.toDateString()} and ${semester.majorMinorChangeEnd.toDateString()}.`,
  };
}
