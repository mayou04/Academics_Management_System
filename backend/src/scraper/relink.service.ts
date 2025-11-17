/**
 * Post-import relinking service
 * Ensures all relationships between imported objects are up-to-date
 */

import { CourseSectionModel, CourseModel } from "@/db/course.schema";
import { InstructorModel, StudentModel } from "@/db/user.schema";
import { linkStudentEntriesToCourseSections } from "@/db/referenceLinker";

export interface RelinkOptions {
  /** Semester ID to relink */
  semesterId?: number;

  /** Optional: filter by subject codes */
  subjects?: string[];
}

export interface RelinkResult {
  warnings: string[];
  errors: string[];
  stats: {
    sectionsRelinked: number;
    instructorsRelinked: number;
    studentsRelinked: number;
    coursesRelinked: number;
  };
}

/**
 * Main relinking orchestrator - runs after any import
 */
export async function relinkAfterImport(options: RelinkOptions = {}): Promise<RelinkResult> {
  const result: RelinkResult = {
    warnings: [],
    errors: [],
    stats: {
      sectionsRelinked: 0,
      instructorsRelinked: 0,
      studentsRelinked: 0,
      coursesRelinked: 0,
    },
  };

  try {
    // Step 1: Relink course sections to courses (if courses were imported separately)
    // const sectionsResult = await relinkCourseSections(options);
    // result.stats.sectionsRelinked = sectionsResult.count;
    // result.warnings.push(...sectionsResult.warnings);
    // result.errors.push(...sectionsResult.errors);

    // Step 2: Link student semester entries to newly imported course sections
    // This ensures that if users were imported before sections, they get linked now
    try {
      await linkStudentEntriesToCourseSections();
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      result.warnings.push(`Failed to link student entries to course sections: ${msg}`);
    }

    // Step 3: Relink instructor teaching assignments
    const instructorsResult = await relinkInstructorSchedules(options);
    result.stats.instructorsRelinked = instructorsResult.count;
    result.warnings.push(...instructorsResult.warnings);
    result.errors.push(...instructorsResult.errors);

    // Step 4: Relink student enrollments (if students were imported)
    const studentsResult = await relinkStudentEnrollments(options);
    result.stats.studentsRelinked = studentsResult.count;
    result.warnings.push(...studentsResult.warnings);
    result.errors.push(...studentsResult.errors);

    // Step 5: Update course metadata (sections offered, etc.)
    const coursesResult = await relinkCourseMetadata(options);
    result.stats.coursesRelinked = coursesResult.count;
    result.warnings.push(...coursesResult.warnings);
    result.errors.push(...coursesResult.errors);

    return result;
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    result.errors.push(`Fatal error during relinking: ${msg}`);
    return result;
  }
}

/**
 * Relink instructor schedules
 * Ensures instructors have correct section references in their schedules
 */
export async function relinkInstructorSchedules(options: RelinkOptions): Promise<{
  count: number;
  warnings: string[];
  errors: string[];
}> {
  const warnings: string[] = [];
  const errors: string[] = [];
  let count = 0;

  try {
    // Build query filter for sections
    const filter: Record<string, unknown> = {};
    if (options.semesterId) {
      filter.semesterId = options.semesterId;
    }

    // Find all sections with instructors
    const sections = await CourseSectionModel.find(filter).populate("instructors").lean();

    // Build instructor schedule map
    const instructorScheduleMap = new Map<string, Set<number>>();

    for (const section of sections) {
      if (section.instructors && Array.isArray(section.instructors)) {
        for (const instructor of section.instructors) {
          const instructorId =
            typeof instructor === "object" && "_id" in instructor ? String(instructor._id) : String(instructor);
          if (!instructorScheduleMap.has(instructorId)) {
            instructorScheduleMap.set(instructorId, new Set());
          }
          instructorScheduleMap.get(instructorId)!.add(section.classNumber as number);
        }
      }
    }

    // Update each instructor's schedule
    for (const [instructorId, classNumbers] of instructorScheduleMap.entries()) {
      try {
        const semesterKey = options.semesterId ? String(options.semesterId) : "default";
        await InstructorModel.findByIdAndUpdate(instructorId, {
          $set: { [`schedules.${semesterKey}`]: Array.from(classNumbers).sort((a, b) => a - b) },
        });
        count++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Failed to update instructor ${instructorId}: ${msg}`);
      }
    }

    return { count, warnings, errors };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    errors.push(`Failed to relink instructor schedules: ${msg}`);
    return { count, warnings, errors };
  }
}

/**
 * Relink student enrollments
 * Ensures students have correct section references in their enrollments
 */
async function relinkStudentEnrollments(options: RelinkOptions): Promise<{
  count: number;
  warnings: string[];
  errors: string[];
}> {
  const warnings: string[] = [];
  const errors: string[] = [];
  let count = 0;

  try {
    // Build query filter for sections
    const filter: Record<string, unknown> = {};
    if (options.semesterId) {
      filter.semesterId = options.semesterId;
    }

    // Find all sections - cast to any to access enrolledStudents if it exists
    const sections = await CourseSectionModel.find(filter).lean();

    // Build student enrollment map
    const studentEnrollmentMap = new Map<string, Set<string>>();

    for (const section of sections) {
      // Check if enrolledStudents field exists (may not be in schema yet)
      const sectionData = section as Record<string, unknown>;
      if (sectionData.enrolledStudents && Array.isArray(sectionData.enrolledStudents)) {
        for (const student of sectionData.enrolledStudents as unknown[]) {
          const studentId =
            typeof student === "object" && student !== null && "_id" in student
              ? String((student as { _id: unknown })._id)
              : String(student);
          if (!studentEnrollmentMap.has(studentId)) {
            studentEnrollmentMap.set(studentId, new Set());
          }
          studentEnrollmentMap.get(studentId)!.add(String(section._id));
        }
      }
    }

    // Update each student's enrollments
    for (const [studentId, sectionIds] of studentEnrollmentMap.entries()) {
      try {
        const semesterKey = options.semesterId ? String(options.semesterId) : "default";
        await StudentModel.findByIdAndUpdate(studentId, {
          $set: { [`enrollments.${semesterKey}`]: Array.from(sectionIds) },
        });
        count++;
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Failed to update student ${studentId}: ${msg}`);
      }
    }

    return { count, warnings, errors };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    errors.push(`Failed to relink student enrollments: ${msg}`);
    return { count, warnings, errors };
  }
}

/**
 * Update course metadata
 * Ensures courses have correct references to their offered sections
 */
async function relinkCourseMetadata(options: RelinkOptions): Promise<{
  count: number;
  warnings: string[];
  errors: string[];
}> {
  const warnings: string[] = [];
  const errors: string[] = [];
  let count = 0;

  try {
    // Build query filter for sections
    const filter: Record<string, unknown> = {};
    if (options.semesterId) {
      filter.semesterId = options.semesterId;
    }

    // Find all sections grouped by course
    const sections = await CourseSectionModel.find(filter).lean();

    // Build course section map
    const courseSectionMap = new Map<string, Set<string>>();

    for (const section of sections) {
      if (section.course) {
        const courseId = String(section.course);
        if (!courseSectionMap.has(courseId)) {
          courseSectionMap.set(courseId, new Set());
        }
        courseSectionMap.get(courseId)!.add(String(section._id));
      }
    }

    // Update each course's metadata (if the schema supports it)
    for (const [courseId, sectionIds] of courseSectionMap.entries()) {
      try {
        // Note: This assumes CourseModel has a sections field
        // If not, you can skip this step or add custom logic
        await CourseModel.findByIdAndUpdate(courseId, {
          $set: { offeredSections: Array.from(sectionIds) },
        });
        count++;
      } catch (err) {
        // Ignore if field doesn't exist
        const msg = err instanceof Error ? err.message : String(err);
        if (!msg.includes("offeredSections")) {
          errors.push(`Failed to update course ${courseId}: ${msg}`);
        }
      }
    }

    return { count, warnings, errors };
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    errors.push(`Failed to relink course metadata: ${msg}`);
    return { count, warnings, errors };
  }
}
