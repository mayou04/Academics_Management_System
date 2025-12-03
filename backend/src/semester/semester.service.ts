import dateService from "@/date/date.service";
import { SemesterModel, UserModel } from "@/db/models";
import { Student } from "@app-types";
import { calculateStanding } from "../../../shared/academic";
import { getPreviousSemester } from "./semester.repository";

export type EnrollmentDateRange = {
  startDate: Date | null | undefined;
  endDate: Date | null | undefined;
};

/**
 * Finds the enrollment date range for a student in a given semester based on their standing and credit count.
 * The previous semester's enrollment windows are used to determine the start date.
 * @param semesterId - The ID of the semester to find the enrollment date for.
 * @param studentId - The ID of the student to determine standing and credits.
 * @returns An object containing the start and end dates of the enrollment window, or null if not found.
 */
export const findEnrollmentDate = async (
  semesterId: number,
  studentId: string,
): Promise<EnrollmentDateRange | null> => {
  const student = (await UserModel.findById(studentId).populate("academicRecord")) as unknown as Student;

  if (!student.academicRecord || typeof student.academicRecord === "string") return null;

  const standing = calculateStanding(student.academicRecord.cumulativeEarnedCredits);

  const semester = await SemesterModel.findOne({ semesterId });
  const previousSemester = await getPreviousSemester(semesterId);

  if (!semester || !previousSemester) return null;

  const enrollmentInfo = semester.enrollmentDates.find((ed) => ed.standing === standing);
  const prevEnrollmentInfo = previousSemester.enrollmentDates.find((ed) => ed.standing === standing);
  if (!enrollmentInfo || !prevEnrollmentInfo) return null;

  if (student.academicRecord.cumulativeEarnedCredits >= enrollmentInfo.priorityCreditThreshold) {
    return {
      startDate: prevEnrollmentInfo.highPriorityWindow.startDate,
      endDate: semester.lateRegistration,
    };
  } else {
    return {
      startDate: prevEnrollmentInfo.lowPriorityWindow.startDate,
      endDate: semester.lateRegistration,
    };
  }
};
/**
 * Checks if the current date is within the enrollment window for a student in a given semester.
 * @param classSemesterId - The ID of the semester for the class.
 * @param studentId - The ID of the student.
 * @returns A boolean indicating whether the current date is within the enrollment window.
 */
export const withinEnrollmentWindow = async (classSemesterId: number, studentId: string): Promise<boolean> => {
  const enrollmentDate = await findEnrollmentDate(classSemesterId, studentId);

  if (!enrollmentDate) return false;

  if (!enrollmentDate.startDate || !enrollmentDate.endDate) return false;

  if (dateService.now() >= enrollmentDate.startDate && dateService.now() <= enrollmentDate.endDate) {
    return true;
  }

  return false;
};
