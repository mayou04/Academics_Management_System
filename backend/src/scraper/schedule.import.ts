/**
 * Schedule import orchestrator
 * Handles: purge → parse → group/merge → upsert
 */
import { CourseSectionModel } from "@/db/course.schema";
import { SemesterModel } from "@/db/semester.schema";
import { InstructorModel } from "@/db/user.schema";
import { mapParsedSectionToDocument, groupSectionsByClassNbr } from "@/scraper/schedule.mapper";
import { type ParsedSection, parseSchedulePdf } from "@/scraper/parser-pdfjs";
import { findOrCreateCourse } from "@/courses/course.repository";
import { relinkAfterImport } from "@/scraper/relink.service";

export interface ImportOptions {
  /** Semester ID to import into */
  semesterId: number;

  /** PDF buffer to parse */
  pdfBuffer: Buffer;

  /** Optional: filter by subject codes (e.g., ["CSE", "AMS"]) */
  subjects?: string[];

  /**
   * If true, delete existing sections for this semester before import.
   * - With subjects filter: deletes only those subjects for the semester
   * - Without subjects filter: deletes all sections for the semester
   */
  replaceExisting?: boolean;
}

export interface ImportResult {
  total: number;
  upserted: number;
  updated: number;
  skipped: number;
  errors: string[];
  warnings: string[];
}

/**
 * Import schedule from PDF
 */
export async function importScheduleFromPdf(options: ImportOptions): Promise<ImportResult> {
  const { semesterId, pdfBuffer, subjects, replaceExisting = false } = options;

  const result: ImportResult = {
    total: 0,
    upserted: 0,
    updated: 0,
    skipped: 0,
    errors: [],
    warnings: [],
  };

  try {
    // Step 0: Fetch semester once for this import (one PDF = one semester)
    const semester = await SemesterModel.findOne({ semesterId: semesterId }).exec();
    if (!semester) {
      throw new Error(`Semester ${semesterId} not found in database`);
    }

    // Step 1: Parse PDF FIRST (before any destructive operations)
    let parsedSections: ParsedSection[];
    try {
      parsedSections = await parseSchedulePdf(pdfBuffer);

      // Validate we got meaningful data before allowing deletion
      if (parsedSections.length === 0) {
        throw new Error("PDF parsing returned zero sections. Import aborted to prevent data loss.");
      }
    } catch (error) {
      const errorMsg = `PDF parsing failed: ${error instanceof Error ? error.message : String(error)}`;
      result.errors.push(errorMsg);
      return result;
    }

    // Step 2: Filter by subjects if specified (do this before deletion to know what we're importing)
    if (subjects && subjects.length > 0) {
      const subjectSet = new Set(subjects.map((s) => s.toUpperCase()));
      parsedSections = parsedSections.filter((s) => subjectSet.has(s.subject.toUpperCase()));

      // Note: Empty filter result is VALID - it means "delete all sections for these subjects"
      // because they don't exist in the new PDF (e.g., all BIO courses canceled this semester)
      if (parsedSections.length === 0) {
        const warnMsg = `No sections found for subjects [${subjects.join(", ")}] in PDF. All existing schedules for these subjects will be deleted.`;
        result.warnings.push(warnMsg);
      }
    }

    // Step 3: NOW safe to delete old data (parsing succeeded and validated)
    if (replaceExisting) {
      const deleteQuery: Record<string, unknown> = { semester: semester._id };

      // Track which instructors are affected by deletions for schedule cleanup
      const affectedInstructorIds: Set<string> = new Set();
      const deletedClassNumbers: Set<number> = new Set();

      if (subjects && subjects.length > 0) {
        // PARTIAL IMPORT: Delete only sections for filtered subjects
        // Find Course ObjectIds for these subjects
        const courseDocs = await Promise.all(
          subjects.map((subj) =>
            // Find all courses for this subject
            CourseSectionModel.db.model("Course").find({ department: subj }).select("_id").exec(),
          ),
        );
        const courseIds = courseDocs.flat().map(({ _id }) => _id);
        deleteQuery.course = { $in: courseIds };
      }

      // CRITICAL: Before deletion, fetch sections to track affected instructors
      // This applies to BOTH partial and full imports
      const sectionsToDelete = await CourseSectionModel.find(deleteQuery)
        .select("classNumber instructors")
        .lean()
        .exec();

      for (const section of sectionsToDelete) {
        deletedClassNumbers.add(section.classNumber);
        if (section.instructors) {
          section.instructors.forEach((id) => affectedInstructorIds.add(id.toString()));
        }
      }

      const deleteResult = await CourseSectionModel.deleteMany(deleteQuery);

      // Step 3b: Clean up instructor schedules for deleted sections
      if (affectedInstructorIds.size > 0) {
        const semesterIdStr = String(semesterId);

        for (const instructorId of affectedInstructorIds) {
          try {
            // Fetch current schedules
            const instructor = await InstructorModel.findById(instructorId).select("schedules").lean().exec();

            if (!instructor) continue;

            // Get existing classNbrs for this semester as plain object
            const schedulesObj = instructor.schedules as Record<string, number[]> | undefined;
            const existingClassNumbers = schedulesObj?.[semesterIdStr] || [];

            // Remove deleted classNumbers
            const remainingClassNumbers = existingClassNumbers.filter(
              (classNumber) => !deletedClassNumbers.has(classNumber),
            );

            // Update instructor schedules
            if (remainingClassNumbers.length === 0) {
              // Remove the semester key entirely if no sections remain
              await InstructorModel.updateOne(
                { _id: instructorId },
                { $unset: { [`schedules.${semesterIdStr}`]: "" } },
              ).exec();
            } else {
              // Update with remaining sections
              await InstructorModel.updateOne(
                { _id: instructorId },
                { $set: { [`schedules.${semesterIdStr}`]: remainingClassNumbers } },
              ).exec();
            }
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            const warnMsg = `Failed to clean schedules for instructor ${instructorId}: ${msg}`;
            result.warnings.push(warnMsg);
          }
        }
      }

      // Warn if we're deleting significantly more than we're importing (but not if intentionally empty)
      const deletedCount = deleteResult.deletedCount;
      if (deletedCount > 0 && parsedSections.length > 0 && parsedSections.length < deletedCount * 0.7) {
        const warnMsg = `Warning: Deleted ${deletedCount} sections, importing ${parsedSections.length}. Possible data loss if the imported PDF is incomplete.`;
        result.warnings.push(warnMsg);
      }
    }

    // Step 4: Group by class number to handle multi-meeting sections
    const groupedSections = groupSectionsByClassNbr(parsedSections);
    result.total = groupedSections.size;

    // Step 5: Process in batches
    const BATCH_SIZE = 100;
    const sectionArray = Array.from(groupedSections.values());

    for (let batchStart = 0; batchStart < sectionArray.length; batchStart += BATCH_SIZE) {
      const batchEnd = Math.min(batchStart + BATCH_SIZE, sectionArray.length);
      const batch = sectionArray.slice(batchStart, batchEnd);

      for (const section of batch) {
        try {
          if (!section.classNbr) {
            result.skipped++;
            result.warnings.push(`Section skipped: missing class number`);
            continue;
          }

          const classNbr = Number(section.classNbr);

          // Map to document data
          const { data, warnings } = await mapParsedSectionToDocument(section, semesterId);
          result.warnings.push(...warnings);

          // IMPORTANT: Remove associatedSections from first pass - will be resolved in second pass
          // The schema expects ObjectId[], but we have string[] (classNbr) at this stage
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { associatedSections, ...dataWithoutAssociations } = data;

          // Construct the courseCode from subject and courseNumber (e.g., "AMS104")
          const courseCode = `${section.subject}${section.courseNumber}`;

          // Use section.subject, section.courseNumber, semester.semesterId for course creation
          const courseDoc = await findOrCreateCourse(
            courseCode,
            section.subject,
            Number(section.courseNumber),
            String(semester.semesterId),
            0,
          );
          const courseId = courseDoc._id;

          // Upsert section using composite index (semesterId, classNbr)

          const updateResult = await CourseSectionModel.updateOne(
            { semesterId, course: courseId, sectionNumber: data.sectionNumber },
            {
              $set: {
                ...dataWithoutAssociations,
                semesterId,
                course: courseId,
              },
            },
            { upsert: true },
          ).exec();

          if (updateResult.upsertedCount && updateResult.upsertedCount > 0) {
            result.upserted++;
          } else if (updateResult.modifiedCount && updateResult.modifiedCount > 0) {
            result.updated++;
          }
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          result.errors.push(`Class ${section.classNbr}: ${msg}`);
        }
      }

      // Small delay between batches to avoid overwhelming DB
      if (batchEnd < sectionArray.length) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    // Step 6: ASSOCIATED SECTIONS - Second pass to resolve classNbr → ObjectId references
    // This updates header sections (synthetic IDs) with ObjectId references to their child sections

    for (const section of sectionArray) {
      if (section.associatedSections && section.associatedSections.length > 0) {
        try {
          const classNbr = Number(section.classNbr);

          // Find ObjectIds for all associated classNbrs
          const associatedObjectIds: unknown[] = [];
          for (const assocClassNbr of section.associatedSections) {
            const assocSection = await CourseSectionModel.findOne({
              semesterId,
              classNumber: Number(assocClassNbr),
            }).exec();

            if (assocSection) {
              associatedObjectIds.push(assocSection._id);
            } else {
              result.warnings.push(`Associated section ${assocClassNbr} not found for section ${classNbr}`);
            }
          }

          // Update the section with resolved ObjectId references
          if (associatedObjectIds.length > 0) {
            await CourseSectionModel.updateOne(
              { semesterId, classNumber: classNbr },
              { $set: { associatedSections: associatedObjectIds } },
            ).exec();
          }
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          result.errors.push(`Failed to resolve associations for class ${section.classNbr}: ${msg}`);
        }
      }
    }

    // Step 7: INSTRUCTOR SCHEDULES - Third pass to link sections to instructor schedules
    // This creates bidirectional relationship: Section → Instructors (done in Step 5), Instructors → Sections (this step)

    try {
      // Validate semester ID before using as Map key
      if (!semesterId || !Number.isFinite(semesterId) || semesterId <= 0) {
        throw new Error(`Invalid semester ID for instructor schedule linking: ${semesterId}`);
      }

      const semesterIdStr = String(semesterId);

      // IMPORTANT: If importing with subject filter, we need to UPDATE schedules intelligently
      // - Without filter: Replace entire semester schedules (all subjects imported)
      // - With filter: Merge with existing schedules (only some subjects imported)

      if (subjects && subjects.length > 0) {
        // PARTIAL IMPORT: Only update schedules for imported subjects
        // Strategy: For each instructor, remove old sections from filtered subjects, add new ones

        // Find all course IDs for the filtered subjects
        const courseDocs = await Promise.all(
          subjects.map((subj) => CourseSectionModel.db.model("Course").find({ department: subj }).select("_id").exec()),
        );
        const filteredCourseIds = courseDocs.flat().map(({ _id }) => _id);

        // Fetch all sections for this semester with their instructors
        const allSemesterSections = await CourseSectionModel.find({
          semesterId,
        })
          .select("classNumber instructors course")
          .lean()
          .exec();

        // Build map of instructorId → Set of classNbrs (from filtered subjects only)
        const instructorScheduleMap = new Map<string, Set<number>>();

        for (const section of allSemesterSections) {
          // Only include sections from the imported subjects
          const isFilteredSubject = filteredCourseIds.some((id) => id.equals(section.course));
          if (!isFilteredSubject) {
            continue;
          }

          if (!section.instructors || section.instructors.length === 0) {
            continue;
          }

          for (const instructorId of section.instructors) {
            const instructorIdStr = instructorId.toString();
            if (!instructorScheduleMap.has(instructorIdStr)) {
              instructorScheduleMap.set(instructorIdStr, new Set());
            }
            instructorScheduleMap.get(instructorIdStr)!.add(section.classNumber);
          }
        }

        // For each affected instructor, merge schedules
        // Use bulkWrite for better performance
        const bulkOps = [];

        for (const [instructorId, newClassNumberSet] of instructorScheduleMap.entries()) {
          try {
            // Fetch current schedules for this instructor
            const instructor = await InstructorModel.findById(instructorId).select("schedules").lean().exec();

            if (!instructor) {
              result.warnings.push(`Instructor ${instructorId} not found during schedule merge`);
              continue;
            }

            // .lean() returns plain object, not Map
            const schedulesObj = instructor.schedules as Record<string, number[]> | undefined;
            const existingClassNumbers = schedulesObj?.[semesterIdStr] || [];

            // Remove classNumbers from filtered subjects (those being replaced)
            const keptClassNumbers = [];
            for (const classNumber of existingClassNumbers) {
              // Check if this classNumber belongs to a filtered subject
              const section = allSemesterSections.find((s) => s.classNumber === classNumber);
              if (section) {
                const isFilteredSubject = filteredCourseIds.some((id) => id.equals(section.course));
                if (!isFilteredSubject) {
                  // Keep sections from non-filtered subjects
                  keptClassNumbers.push(classNumber);
                }
              }
              // Section not found in current semester - skip it (don't keep it)
            }

            // Merge: kept sections + new sections from import
            const mergedClassNumbers = [...new Set([...keptClassNumbers, ...Array.from(newClassNumberSet)])];
            mergedClassNumbers.sort((a, b) => a - b);

            bulkOps.push({
              updateOne: {
                filter: { _id: instructorId },
                update: { $set: { [`schedules.${semesterIdStr}`]: mergedClassNumbers } },
              },
            });
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            result.errors.push(`Failed to merge schedules for instructor ${instructorId}: ${msg}`);
          }
        }

        // Execute bulk update
        if (bulkOps.length > 0) {
          try {
            await InstructorModel.bulkWrite(bulkOps, { ordered: false });
          } catch (error) {
            const msg = error instanceof Error ? error.message : String(error);
            result.errors.push(`Bulk write failed for instructor schedules: ${msg}`);
          }
        }
      } else {
        // FULL IMPORT: Replace entire semester schedules
        // Fetch all imported sections with their instructor references
        const allImportedSections = await CourseSectionModel.find({
          semesterId,
        })
          .select("classNumber instructors")
          .lean()
          .exec();

        // Build map of instructorId → Set of classNbrs
        const instructorScheduleMap = new Map<string, Set<number>>();

        for (const section of allImportedSections) {
          if (!section.instructors || section.instructors.length === 0) {
            continue;
          }

          for (const instructorId of section.instructors) {
            const instructorIdStr = instructorId.toString();
            if (!instructorScheduleMap.has(instructorIdStr)) {
              instructorScheduleMap.set(instructorIdStr, new Set());
            }
            instructorScheduleMap.get(instructorIdStr)!.add(section.classNumber);
          }
        }

        // Use bulkWrite for better performance
        const bulkOps = Array.from(instructorScheduleMap.entries()).map(([instructorId, classNumberSet]) => {
          const classNumbers = Array.from(classNumberSet).sort((a, b) => a - b);
          return {
            updateOne: {
              filter: { _id: instructorId },
              update: { $set: { [`schedules.${semesterIdStr}`]: classNumbers } },
            },
          };
        });

        if (bulkOps.length > 0) {
          const bulkResult = await InstructorModel.bulkWrite(bulkOps, { ordered: false });

          // Check for instructors that weren't found
          if (bulkResult.matchedCount < bulkOps.length) {
            const warnMsg = `${bulkOps.length - bulkResult.matchedCount} instructor(s) referenced in sections but not found in database`;
            result.warnings.push(warnMsg);
          }
        }
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      result.errors.push(`Failed to update instructor schedules: ${msg}`);
    }

    // Step 7: Run post-import relinking to ensure all relationships are up-to-date
    try {
      const relinkResult = await relinkAfterImport({ semesterId, subjects });
      result.warnings.push(...relinkResult.warnings);
      if (relinkResult.errors.length > 0) {
        result.errors.push(...relinkResult.errors);
      }
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      result.warnings.push(`Post-import relinking encountered issues: ${msg}`);
    }

    return result;
  } catch (error) {
    // Catch any unexpected errors
    const errorMsg = `Unexpected error during import: ${error instanceof Error ? error.message : String(error)}`;
    result.errors.push(errorMsg);
    throw error;
  }
}
