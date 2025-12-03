import { CourseSectionModel, StudentSemesterEntryModel } from "@/db/models";
import { hasAdvisorAccessToCourse } from "@/utils/academicUnit.utils";
import type { ApiRosterStudent, User } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { UserRole } from "@shared/user";
import { getGradeValue } from "../../data/no-gpnc-courses";

// Re-export for backwards compatibility
export type RosterStudent = ApiRosterStudent;

export interface GradeUpdate {
  studentSemesterEntryId: string; // Required - the enrollment record ID
  newGrade: string;
}

/**
 * Get roster of students enrolled in a course section
 * @param classNbr - The class number (classNbr) of the section
 * @param semesterId - Optional semester ID to disambiguate sections with same classNbr
 * @param user - The authenticated user requesting the roster (for authorization)
 * @returns Array of enrolled students with their grade information
 */
export async function getSectionRoster(
  classNbr: number,
  semesterId?: number,
  user?: User,
): Promise<ApiResponse<ApiRosterStudent[]>> {
  try {
    // Build query for the section
    const sectionQuery: Record<string, unknown> = { classNumber: classNbr };
    if (semesterId) {
      sectionQuery.semesterId = semesterId;
    }

    // Find the course section and populate course to get subject
    const section = await CourseSectionModel.findOne(sectionQuery).populate("course").lean().exec();

    if (!section) {
      return {
        type: "simple",
        success: false,
        message: "Course section not found",
        data: [],
        statusCode: 404,
      };
    }

    // TP: Claude Sonnet 4 - Added authorization check for academic advisors
    // Authorization check: registrars can view all, instructors can view their classes, advisors based on scope
    if (user) {
      const userRole = user.role;

      // Registrars have access to all rosters
      if (userRole === UserRole.Registrar) {
        // Access granted
      }
      // Instructors can only view rosters for classes they teach
      else if (userRole === UserRole.Instructor) {
        const isInstructor = section.instructors?.some((instructorId) => String(instructorId) === String(user._id));
        if (!isInstructor) {
          return {
            type: "simple",
            success: false,
            message: "Access denied: You are not an instructor for this course section",
            data: [],
            statusCode: 403,
          };
        }
      }
      // Academic advisors: check scope based on level and academic unit
      else if (userRole === UserRole.AcademicAdvisor) {
        // Get the course subject/department
        const course = section.course as unknown as { department: string };
        const courseSubject = course?.department;

        if (!courseSubject) {
          return {
            type: "simple",
            success: false,
            message: "Course information not available",
            data: [],
            statusCode: 500,
          };
        }

        const advisorLevel = user.level || "department";
        const advisorAcademicUnit = user.academicUnit || [];

        const hasAccess = hasAdvisorAccessToCourse(advisorLevel, advisorAcademicUnit, courseSubject);

        if (!hasAccess) {
          return {
            type: "simple",
            success: false,
            message: "Access denied: This course is not in your academic unit",
            data: [],
            statusCode: 403,
          };
        }
      }
      // Students and other roles cannot access rosters
      else {
        return {
          type: "simple",
          success: false,
          message: "Access denied: Insufficient permissions to view roster",
          data: [],
          statusCode: 403,
        };
      }
    }

    // Fetch all enrolled students for this section using aggregation pipeline
    // This includes students with and without grades (both Enrolled and Completed status)
    const enrolledEntries = await StudentSemesterEntryModel.aggregate([
      {
        $match: {
          courseSection: section._id,
          status: { $in: ["Enrolled", "Completed"] }, // Get both enrolled and completed students
        },
      },
      {
        // Find the StudentSemester that contains this entry
        $lookup: {
          from: "studentsemesters",
          localField: "_id",
          foreignField: "courses",
          as: "studentSemester",
        },
      },
      { $unwind: "$studentSemester" },
      {
        // Find the AcademicRecord that contains this StudentSemester
        $lookup: {
          from: "academicrecords",
          localField: "studentSemester._id",
          foreignField: "completedSemesters",
          as: "academicRecordCompleted",
        },
      },
      {
        // Also check plannedSchedules
        $lookup: {
          from: "academicrecords",
          localField: "studentSemester._id",
          foreignField: "plannedSchedules",
          as: "academicRecordPlanned",
        },
      },
      {
        // Combine both lookups
        $addFields: {
          academicRecord: {
            $concatArrays: ["$academicRecordCompleted", "$academicRecordPlanned"],
          },
        },
      },
      { $unwind: "$academicRecord" },
      {
        // Find the User that has this AcademicRecord
        $lookup: {
          from: "users",
          localField: "academicRecord._id",
          foreignField: "academicRecord",
          as: "user",
        },
      },
      { $unwind: "$user" },
      {
        $project: {
          studentSemesterEntryId: "$_id", // The ID used for grade submission
          _id: "$user._id",
          SBU_ID: "$user.SBU_ID",
          name: "$user.name",
          email: "$user.email",
          gradeSymbol: "$gradeSymbol",
        },
      },
      {
        $sort: { name: 1 }, // Sort alphabetically by name
      },
    ]);

    // Map to roster student format
    const rosterStudents: RosterStudent[] = enrolledEntries.map((entry) => ({
      _id: String(entry._id),
      SBU_ID: entry.SBU_ID,
      name: entry.name,
      email: entry.email,
      gradeSymbol: entry.gradeSymbol,
      studentSemesterEntryId: String(entry.studentSemesterEntryId),
    }));

    return {
      type: "simple",
      success: true,
      message: rosterStudents.length > 0 ? `Found ${rosterStudents.length} students` : "No students enrolled",
      data: rosterStudents,
      statusCode: 200,
    };
  } catch (error) {
    console.error("Error fetching section roster:", error);
    return {
      type: "simple",
      success: false,
      message: error instanceof Error ? error.message : "Failed to fetch roster",
      data: [],
      statusCode: 500,
    };
  }
}

/**
 * Get enrollment count for a course section
 * @param classNbr - The class number of the section
 * @param semesterId - Optional semester ID
 * @returns The number of enrolled students
 */
export async function getSectionEnrollmentCount(classNbr: number, semesterId?: number): Promise<number> {
  try {
    const sectionQuery: Record<string, unknown> = { classNumber: classNbr };
    if (semesterId) {
      sectionQuery.semesterId = semesterId;
    }

    const section = await CourseSectionModel.findOne(sectionQuery).select("_id").lean().exec();

    if (!section) {
      return 0;
    }

    // Count enrolled students via StudentSemesterEntry (includes both Enrolled and Completed)
    const count = await StudentSemesterEntryModel.countDocuments({
      courseSection: section._id,
      status: { $in: ["Enrolled", "Completed"] },
    });

    return count;
  } catch (error) {
    console.error("Error fetching enrollment count:", error);
    return 0;
  }
}

/**
 * Submit grades for multiple students in a course section
 * @param classNbr - The class number of the section
 * @param grades - Array of grade updates
 * @param instructorId - The ID of the instructor submitting grades (for audit log)
 * @returns ApiResponse with success/failure status
 */
export async function submitGrades(
  _classNbr: number, // TODO: Could validate section exists
  grades: GradeUpdate[],
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _instructorId: string, // TODO: Use for audit log
): Promise<ApiResponse<{ updated: number }>> {
  try {
    let updated = 0;

    for (const gradeUpdate of grades) {
      // Find the StudentSemesterEntry directly
      const studentSemesterEntry = await StudentSemesterEntryModel.findById(gradeUpdate.studentSemesterEntryId);

      if (!studentSemesterEntry) {
        console.warn(`StudentSemesterEntry not found for ${gradeUpdate.studentSemesterEntryId}, skipping`);
        continue;
      }

      // const previousGrade = studentSemesterEntry.gradeSymbol; // TODO: Use for audit log

      // Apply GPNC logic if student selected GPNC for this course
      let finalGrade = gradeUpdate.newGrade;

      if (studentSemesterEntry.GPNC) {
        const thresholdGrade = studentSemesterEntry.GPNC;
        const actualGrade = gradeUpdate.newGrade;

        const actualValue = getGradeValue(actualGrade);
        const thresholdValue = getGradeValue(thresholdGrade);

        if (actualValue >= 0 && thresholdValue >= 0) {
          if (actualGrade === "F") {
            // Failed: Record NC (No Credit)
            finalGrade = "NC";
          } else if (actualValue >= thresholdValue) {
            // Meets or exceeds threshold: Keep actual letter grade (counts toward GPA)
            finalGrade = actualGrade;
          } else {
            // Below threshold but passing: Record P (Pass) (does not count toward GPA)
            finalGrade = "P";
          }
        }
      }

      // Update the grade
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      studentSemesterEntry.gradeSymbol = finalGrade as any; // Type validated by frontend

      // Change status to Completed when grade is assigned
      studentSemesterEntry.status = "Completed" as any;

      // IMPORTANT: Use .save() to trigger middleware that recalculates GPA
      await studentSemesterEntry.save(); // This triggers pre-save and post-save middleware

      // TODO: Add audit log entry for grade change
      // Should create entry in student's academicRecord.auditLog:
      // {
      //   action: "grade updated",
      //   field: "grades",
      //   previousValue: { classNbr, grade: previousGrade },
      //   newValue: { classNbr, grade: newGrade },
      //   timestamp: new Date(),
      //   performedBy: instructorId,
      //   role: "instructor",
      //   note: ""
      // }

      updated++;
    }

    return {
      type: "simple",
      success: true,
      message: `Successfully updated ${updated} grade(s)`,
      data: { updated },
      statusCode: 200,
    };
  } catch (error) {
    console.error("Error submitting grades:", error);
    return {
      type: "simple",
      success: false,
      message: error instanceof Error ? error.message : "Failed to submit grades",
      data: { updated: 0 },
      statusCode: 500,
    };
  }
}

/**
 * Replace an incomplete (I) grade with a final grade
 * @param studentSemesterEntryId - The ID of the student semester entry
 * @param newGrade - The replacement grade (cannot be "I")
 * @param instructorId - The ID of the instructor replacing the grade (for audit log)
 * @returns ApiResponse with success/failure status
 */
export async function replaceIncompleteGrade(
  studentSemesterEntryId: string,
  newGrade: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _instructorId: string, // TODO: Use for audit log
): Promise<ApiResponse<null>> {
  try {
    // Validate that new grade is not "I"
    if (newGrade === "I") {
      return {
        type: "simple",
        success: false,
        message: "Cannot replace incomplete with incomplete",
        data: null,
        statusCode: 400,
      };
    }

    // Find the StudentSemesterEntry
    const studentSemesterEntry = await StudentSemesterEntryModel.findById(studentSemesterEntryId);

    if (!studentSemesterEntry) {
      return {
        type: "simple",
        success: false,
        message: "Student semester entry not found",
        data: null,
        statusCode: 404,
      };
    }

    // Verify current grade is "I"
    if (studentSemesterEntry.gradeSymbol !== "I") {
      return {
        type: "simple",
        success: false,
        message: "Current grade is not incomplete",
        data: null,
        statusCode: 400,
      };
    }

    // Update the grade
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    studentSemesterEntry.gradeSymbol = newGrade as any; // Type validated by caller

    // IMPORTANT: Use .save() to trigger middleware that recalculates GPA
    await studentSemesterEntry.save(); // This triggers pre-save and post-save middleware

    // TODO: Add audit log entry for incomplete replacement
    // Should create entry in student's academicRecord.auditLog

    return {
      type: "simple",
      success: true,
      message: `Incomplete grade replaced with ${newGrade}`,
      data: null,
      statusCode: 200,
    };
  } catch (error) {
    console.error("Error replacing incomplete grade:", error);
    return {
      type: "simple",
      success: false,
      message: error instanceof Error ? error.message : "Failed to replace incomplete grade",
      data: null,
      statusCode: 500,
    };
  }
}
