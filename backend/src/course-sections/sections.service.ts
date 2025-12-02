import { CourseSectionModel, GradeEntryModel, StudentSemesterEntryModel } from "@/db/models";
import { hasAdvisorAccessToCourse } from "@/utils/academicUnit.utils";
import type { ApiRosterStudent, User } from "@app-types";
import { ApiResponse } from "@shared/apiResponse";
import { UserRole } from "@shared/user";

// Re-export for backwards compatibility
export type RosterStudent = ApiRosterStudent;

export interface GradeUpdate {
  gradeEntryId?: string; // Optional - will be created if missing
  studentSemesterEntryId: string; // Required - the enrollment record
  studentId: string; // Required - the student user ID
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
    // This includes students with and without grades
    const enrolledEntries = await StudentSemesterEntryModel.aggregate([
      {
        $match: {
          courseSection: section._id,
          status: "Enrolled", // Only get enrolled students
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
        // Find the GradeEntry for this student (may not exist)
        $lookup: {
          from: "gradeentries",
          let: { entryId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$studentSemesterEntry", "$$entryId"] },
              },
            },
          ],
          as: "gradeEntry",
        },
      },
      {
        $project: {
          studentSemesterEntryId: "$_id", // Save this before changing _id
          _id: "$user._id",
          SBU_ID: "$user.SBU_ID",
          name: "$user.name",
          email: "$user.email",
          gradeSymbol: "$gradeSymbol",
          gradeEntryId: { $arrayElemAt: ["$gradeEntry._id", 0] },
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
      gradeEntryId: entry.gradeEntryId ? String(entry.gradeEntryId) : undefined,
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

    const section = await CourseSectionModel.findOne(sectionQuery).select("gradeEntries").lean().exec();

    if (!section) {
      return 0;
    }

    return section.gradeEntries?.length || 0;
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
  _instructorId: string, // TODO: Use for audit log
): Promise<ApiResponse<{ updated: number }>> {
  try {
    let updated = 0;

    for (const gradeUpdate of grades) {
      let gradeEntry;

      // Try to find existing grade entry
      if (gradeUpdate.gradeEntryId) {
        gradeEntry = await GradeEntryModel.findById(gradeUpdate.gradeEntryId)
          .populate("studentSemesterEntry")
          .populate("student")
          .exec();
      }

      // If no grade entry exists, create one
      if (!gradeEntry) {
        console.log(`Creating new GradeEntry for student ${gradeUpdate.studentId}`);
        gradeEntry = await GradeEntryModel.create({
          student: gradeUpdate.studentId,
          studentSemesterEntry: gradeUpdate.studentSemesterEntryId,
        });

        // Populate the fields for consistency
        gradeEntry = await GradeEntryModel.findById(gradeEntry._id)
          .populate("studentSemesterEntry")
          .populate("student")
          .exec();

        if (!gradeEntry) {
          console.warn(`Failed to create grade entry for student ${gradeUpdate.studentId}, skipping`);
          continue;
        }
      }

      // Type guard for populated fields
      if (typeof gradeEntry.studentSemesterEntry === "string") {
        console.warn(`StudentSemesterEntry not populated for ${gradeUpdate.gradeEntryId}, skipping`);
        continue;
      }

      // const previousGrade = gradeEntry.studentSemesterEntry.gradeSymbol; // TODO: Use for audit log

      // Update the StudentSemesterEntry with the new grade
      // IMPORTANT: Use .save() to trigger middleware that recalculates GPA
      const studentSemesterEntry = await StudentSemesterEntryModel.findById(gradeEntry.studentSemesterEntry._id);
      if (studentSemesterEntry) {
        studentSemesterEntry.gradeSymbol = gradeUpdate.newGrade as any; // Type validated by frontend
        await studentSemesterEntry.save(); // This triggers pre-save and post-save middleware
      }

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
 * @param gradeEntryId - The ID of the grade entry
 * @param newGrade - The replacement grade (cannot be "I")
 * @param instructorId - The ID of the instructor replacing the grade (for audit log)
 * @returns ApiResponse with success/failure status
 */
export async function replaceIncompleteGrade(
  gradeEntryId: string,
  newGrade: string,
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

    // Find the grade entry
    const gradeEntry = await GradeEntryModel.findById(gradeEntryId)
      .populate("studentSemesterEntry")
      .populate("student")
      .exec();

    if (!gradeEntry) {
      return {
        type: "simple",
        success: false,
        message: "Grade entry not found",
        data: null,
        statusCode: 404,
      };
    }

    // Type guard for populated fields
    if (typeof gradeEntry.studentSemesterEntry === "string") {
      return {
        type: "simple",
        success: false,
        message: "Student semester entry not found",
        data: null,
        statusCode: 500,
      };
    }

    // Get current grade (using 'grade' field which is the string value)
    const semesterEntry = gradeEntry.studentSemesterEntry as unknown as { grade?: string };
    const currentGrade = semesterEntry.grade;

    // Verify current grade is "I"
    if (currentGrade !== "I") {
      return {
        type: "simple",
        success: false,
        message: "Current grade is not incomplete",
        data: null,
        statusCode: 400,
      };
    }

    // Update the StudentSemesterEntry with the new grade
    // IMPORTANT: Use .save() to trigger middleware that recalculates GPA
    const studentSemesterEntry = await StudentSemesterEntryModel.findById(gradeEntry.studentSemesterEntry._id);
    if (studentSemesterEntry) {
      studentSemesterEntry.gradeSymbol = newGrade as any; // Type validated by caller
      await studentSemesterEntry.save(); // This triggers pre-save and post-save middleware
    }

    // Clear the incomplete deadline
    await GradeEntryModel.findByIdAndUpdate(gradeEntryId, {
      incompleteDeadline: null,
    });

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
