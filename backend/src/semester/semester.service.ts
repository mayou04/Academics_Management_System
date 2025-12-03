import dateService from "@/date/date.service";
import { SemesterModel, UserModel } from "@/db/models";
import { Student } from "@app-types";
import { calculateStanding } from "../../../shared/academic";

export const findEnrollmentDate = async (semesterId: number, student: Student) => {
  if (!student.academicRecord || typeof student.academicRecord === "string") return null;

  const standing = calculateStanding(student.academicRecord.cumulativeEarnedCredits);

  const semester = await SemesterModel.findOne({ semesterId });

  if (!semester) return null;

  const enrollmentInfo = semester.enrollmentDates.find((ed) => ed.standing === standing);

  if (!enrollmentInfo) return null;

  if (student.academicRecord.cumulativeEarnedCredits >= enrollmentInfo.priorityCreditThreshold) {
    return {
      ...enrollmentInfo.highPriorityWindow,
      lateRegistrationDate: semester.lateRegistration,
    };
  } else {
    return {
      ...enrollmentInfo.lowPriorityWindow,
      lateRegistrationDate: semester.lateRegistration,
    };
  }
};

export const withinEnrollmentWindow = async (semesterId: number, studentId: string) => {
  const student = (await UserModel.findById(studentId).populate("academicRecord")) as unknown as Student;

  const enrollmentDate = await findEnrollmentDate(semesterId, student);

  if (!enrollmentDate) return false;

  if (!enrollmentDate.startDate) return false;

  if (dateService.now() >= enrollmentDate.startDate || dateService.now() <= enrollmentDate.lateRegistrationDate) {
    return true;
  }

  return false;
};
