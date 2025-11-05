/**
 * Schedule import orchestrator
 * Handles: purge → parse → group/merge → upsert
 */
// TODO: Clean up log in this file
import { CourseSectionModel } from "@/db/course.schema";
import { SemesterModel } from "@/db/semester.schema";
import { InstructorModel } from "@/db/user.schema";
import { debugLog, isScheduleImportLoggerDebug } from "@/utils/scheduleImportDebug";
import { mapParsedSectionToDocument, groupSectionsByClassNbr } from "@/scraper/schedule.mapper";
import { type ParsedSection, parseSchedulePdf } from "@/scraper/parser-pdfjs";
import { ImportLogger } from "@/utils/importLogger"; // TODO: [IMPORT_LOGGER_REMOVE] ImportLogger integration - mark for removal when logging is no longer needed
import { findOrCreateCourse } from "@/courses/course.repository";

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

  // Build logger depending on env flags: only enable ImportLogger if console debug AND logger flag are true
  const loggerEnabled = isScheduleImportLoggerDebug();
  const logger = loggerEnabled
    ? (() => {
        const l = new ImportLogger("schedule", `semester-${semesterId}`);
        l.startCapture();
        return l;
      })()
    : {
        startCapture: () => {},
        stopCapture: () => {},
        info: (...args: unknown[]) => {
          void args;
        },
        warning: (...args: unknown[]) => {
          void args;
        },
        error: (...args: unknown[]) => {
          void args;
        },
        success: (...args: unknown[]) => {
          void args;
        },
        finalize: async (...args: unknown[]) => {
          void args;
        },
      };

  const result: ImportResult = {
    total: 0,
    upserted: 0,
    updated: 0,
    skipped: 0,
    errors: [],
    warnings: [],
  };

  try {
    logger.info("Starting PDF schedule import", {
      // [IMPORT_LOGGER_REMOVE]
      semesterId,
      bufferSize: pdfBuffer.length,
      subjects: subjects?.join(", ") || "all",
      replaceExisting,
    });

    debugLog("Starting PDF schedule import:", {
      semesterId,
      bufferSize: pdfBuffer.length,
      subjects: subjects?.join(", ") || "all",
      replaceExisting,
    });

    // Step 0: Fetch semester once for this import (one PDF = one semester)
    const semester = await SemesterModel.findOne({ sem_id: semesterId }).exec();
    if (!semester) {
      throw new Error(`Semester ${semesterId} not found in database`);
    }
    const semesterTerm = `${semester.term} ${semester.year}`; // e.g., "Fall 2025"
    debugLog(`Semester term: ${semesterTerm}`);

    // Step 1: Parse PDF FIRST (before any destructive operations)
    let parsedSections: ParsedSection[];
    try {
      logger.info("Parsing PDF..."); // [IMPORT_LOGGER_REMOVE]
      parsedSections = await parseSchedulePdf(pdfBuffer);
      logger.success(`Parsed ${parsedSections.length} sections from PDF`); // [IMPORT_LOGGER_REMOVE]
      debugLog(`Parsed ${parsedSections.length} sections from PDF`);

      // Validate we got meaningful data before allowing deletion
      if (parsedSections.length === 0) {
        throw new Error("PDF parsing returned zero sections. Import aborted to prevent data loss.");
      }
    } catch (error) {
      const errorMsg = `PDF parsing failed: ${error instanceof Error ? error.message : String(error)}`;
      result.errors.push(errorMsg);

      // Finalize log before returning
      await logger.finalize({
        // [IMPORT_LOGGER_REMOVE]
        success: false,
        summary: "Import failed during PDF parsing - old data preserved",
        stats: result,
      });

      return result;
    }

    // Step 2: Filter by subjects if specified (do this before deletion to know what we're importing)
    if (subjects && subjects.length > 0) {
      const subjectSet = new Set(subjects.map((s) => s.toUpperCase()));
      const beforeCount = parsedSections.length;
      parsedSections = parsedSections.filter((s) => subjectSet.has(s.subject.toUpperCase()));
      logger.info(
        // [IMPORT_LOGGER_REMOVE]
        `Filtered to ${parsedSections.length} sections (from ${beforeCount}) for subjects: ${subjects.join(", ")}`,
      );
      debugLog(
        `Filtered to ${parsedSections.length} sections (from ${beforeCount}) for subjects: ${subjects.join(", ")}`,
      );

      // Note: Empty filter result is VALID - it means "delete all sections for these subjects"
      // because they don't exist in the new PDF (e.g., all BIO courses canceled this semester)
      if (parsedSections.length === 0) {
        const warnMsg = `No sections found for subjects [${subjects.join(", ")}] in PDF. All existing class schedules for these subjects will be deleted.`;
        result.warnings.push(warnMsg);
        logger.warning(warnMsg); // [IMPORT_LOGGER_REMOVE]
        console.warn(warnMsg); // Always show this warning to admin
      }
    }

    // Step 3: NOW safe to delete old data (parsing succeeded and validated)
    if (replaceExisting) {
      const deleteQuery: Record<string, unknown> = { semester: semester._id };

      if (subjects && subjects.length > 0) {
        // Delete only sections for filtered subjects
        // Need to find Course ObjectIds for these subjects
        const courseDocs = await Promise.all(
          subjects.map((subj) =>
            // Find all courses for this subject
            CourseSectionModel.db.model("Course").find({ department: subj }).select("_id").exec(),
          ),
        );
        const courseIds = courseDocs.flat().map(({ _id }) => _id);
        deleteQuery.course = { $in: courseIds };

        logger.info(`Deleting existing sections for subjects: ${subjects.join(", ")}`, { semesterId }); // [IMPORT_LOGGER_REMOVE]
        debugLog(`Deleting existing sections for semester ${semesterId} and subjects: ${subjects.join(", ")}`);
      } else {
        logger.info("Deleting all existing sections for semester", { semesterId }); // [IMPORT_LOGGER_REMOVE]
        debugLog(`Deleting all existing sections for semester ${semesterId}`);
      }

      const deleteResult = await CourseSectionModel.deleteMany(deleteQuery);
      logger.success(`Deleted ${deleteResult.deletedCount} existing sections`); // [IMPORT_LOGGER_REMOVE]
      debugLog(`Deleted ${deleteResult.deletedCount} existing sections`);

      // Warn if we're deleting significantly more than we're importing (but not if intentionally empty)
      const deletedCount = deleteResult.deletedCount;
      if (deletedCount > 0 && parsedSections.length > 0 && parsedSections.length < deletedCount * 0.7) {
        const warnMsg = `Warning: Deleted ${deletedCount} sections, importing ${parsedSections.length}. Possible data loss if the imported PDF is incomplete.`;
        result.warnings.push(warnMsg);
        logger.warning(warnMsg); // [IMPORT_LOGGER_REMOVE]
        console.warn(warnMsg); // Always show this warning
      }
    }

    // Step 4: Group by class number to handle multi-meeting sections (moved filter logic above)
    const groupedSections = groupSectionsByClassNbr(parsedSections);
    logger.info(`Grouped into ${groupedSections.size} unique sections`); // [IMPORT_LOGGER_REMOVE]
    debugLog(`Grouped into ${groupedSections.size} unique sections`);

    result.total = groupedSections.size;

    // Step 5: Process in batches
    const BATCH_SIZE = 100;
    const sectionArray = Array.from(groupedSections.values());

    logger.info(`Processing ${sectionArray.length} sections in batches of ${BATCH_SIZE}`); // [IMPORT_LOGGER_REMOVE]

    for (let batchStart = 0; batchStart < sectionArray.length; batchStart += BATCH_SIZE) {
      const batchEnd = Math.min(batchStart + BATCH_SIZE, sectionArray.length);
      const batch = sectionArray.slice(batchStart, batchEnd);

      const batchNum = Math.floor(batchStart / BATCH_SIZE) + 1;
      const totalBatches = Math.ceil(sectionArray.length / BATCH_SIZE);
      const batchMsg = `Processing batch ${batchNum}/${totalBatches} (${batchStart + 1}-${batchEnd} of ${sectionArray.length})`;

      logger.info(batchMsg); // [IMPORT_LOGGER_REMOVE]
      debugLog(batchMsg);

      for (const section of batch) {
        try {
          if (!section.classNbr) {
            result.skipped++;
            const warnMsg = `Section skipped: missing class number`;
            result.warnings.push(warnMsg);
            logger.warning(warnMsg, { section: section.subject + section.courseNumber }); // [IMPORT_LOGGER_REMOVE]
            continue;
          }

          const classNbr = Number(section.classNbr);

          // Map to document data
          const { data, warnings } = await mapParsedSectionToDocument(section, semesterId);
          result.warnings.push(...warnings);

          // Log warnings from mapping
          warnings.forEach((w) => logger.warning(w, { classNbr })); // [IMPORT_LOGGER_REMOVE]

          // IMPORTANT: Remove associatedSections from first pass - will be resolved in second pass
          // The schema expects ObjectId[], but we have string[] (classNbr) at this stage
          // eslint-disable-next-line @typescript-eslint/no-unused-vars
          const { associatedSections, ...dataWithoutAssociations } = data;

          // Use section.subject, section.courseNumber, semester.term, semester.year for course creation
          const courseDoc = await findOrCreateCourse(
            String(data.course),
            section.subject,
            Number(section.courseNumber),
            semester.term,
            semester.year,
          );
          const courseId = courseDoc._id;

          // Upsert section using composite index (semester, classNbr)
          // classNbr is no longer unique across semesters, so we query by both
          // Set semester and course as ObjectIds
          const updateResult = await CourseSectionModel.updateOne(
            { semester: semester._id, classNbr },
            {
              $set: {
                ...dataWithoutAssociations,
                semester: semester._id,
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
          const errorMsg = `Class ${section.classNbr}: ${msg}`;
          result.errors.push(errorMsg);
          logger.error(errorMsg); // [IMPORT_LOGGER_REMOVE]
        }
      }

      // Small delay between batches to avoid overwhelming DB
      if (batchEnd < sectionArray.length) {
        await new Promise((resolve) => setTimeout(resolve, 10));
      }
    }

    const finalStats = {
      total: result.total,
      upserted: result.upserted,
      updated: result.updated,
      skipped: result.skipped,
      errorCount: result.errors.length,
      warningCount: result.warnings.length,
    };

    logger.info("Import complete", finalStats); // [IMPORT_LOGGER_REMOVE]
    debugLog("Import complete:", finalStats);

    // Step 6: ASSOCIATED SECTIONS - Second pass to resolve classNbr → ObjectId references
    // This updates header sections (synthetic IDs) with ObjectId references to their child sections
    debugLog("\n=== Resolving associated sections (second pass) ===");
    logger.info("Starting second pass to resolve associated sections"); // [IMPORT_LOGGER_REMOVE]

    let associationsResolved = 0;
    let associationErrors = 0;

    for (const section of sectionArray) {
      if (section.associatedSections && section.associatedSections.length > 0) {
        try {
          const classNbr = Number(section.classNbr);

          // Find ObjectIds for all associated classNbrs
          const associatedObjectIds: unknown[] = [];
          for (const assocClassNbr of section.associatedSections) {
            const assocSection = await CourseSectionModel.findOne({
              semester: semester._id,
              classNbr: Number(assocClassNbr),
            }).exec();

            if (assocSection) {
              associatedObjectIds.push(assocSection._id);
            } else {
              const warnMsg = `Associated section ${assocClassNbr} not found for section ${classNbr}`;
              result.warnings.push(warnMsg);
              logger.warning(warnMsg); // [IMPORT_LOGGER_REMOVE]
            }
          }

          // Update the section with resolved ObjectId references
          if (associatedObjectIds.length > 0) {
            await CourseSectionModel.updateOne(
              { semester: semester._id, classNbr },
              { $set: { associatedSections: associatedObjectIds } },
            ).exec();
            associationsResolved++;
            debugLog(`  Resolved ${associatedObjectIds.length} associations for section ${classNbr}`);
          }
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          const errorMsg = `Failed to resolve associations for class ${section.classNbr}: ${msg}`;
          result.errors.push(errorMsg);
          logger.error(errorMsg); // [IMPORT_LOGGER_REMOVE]
          associationErrors++;
        }
      }
    }

    debugLog(`Associations resolved: ${associationsResolved} sections, ${associationErrors} errors`);

    // Step 7: INSTRUCTOR SCHEDULES - Third pass to link sections to instructor schedules
    // This creates bidirectional relationship: Section → Instructors (done in Step 5), Instructors → Sections (this step)
    debugLog("\n=== Updating instructor schedules (third pass) ===");

    let instructorsUpdated = 0;
    let instructorScheduleErrors = 0;

    try {
      // Fetch all imported sections with their instructor references
      const allImportedSections = await CourseSectionModel.find({
        semester: semester._id,
      })
        .select("classNbr instructors")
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
          instructorScheduleMap.get(instructorIdStr)!.add(section.classNbr);
        }
      }

      debugLog(`Built schedule map for ${instructorScheduleMap.size} instructors`);

      // Update each instructor's schedules Map
      const semesterIdStr = String(semesterId);

      for (const [instructorId, classNbrSet] of instructorScheduleMap.entries()) {
        try {
          const classNbrs = Array.from(classNbrSet).sort((a, b) => a - b);

          // Update instructor's schedules map for this semester
          // Using dot notation to update specific Map key
          const updateResult = await InstructorModel.updateOne(
            { _id: instructorId },
            { $set: { [`schedules.${semesterIdStr}`]: classNbrs } },
          ).exec();

          if (updateResult.modifiedCount > 0 || updateResult.matchedCount > 0) {
            instructorsUpdated++;
            debugLog(`  Updated instructor ${instructorId}: ${classNbrs.length} sections`);
          } else {
            // const warnMsg = `Instructor ${instructorId} not found in database (temporary instructor?)`;
            // result.warnings.push(warnMsg);
          }
        } catch (error) {
          const msg = error instanceof Error ? error.message : String(error);
          const errorMsg = `Failed to update schedules for instructor ${instructorId}: ${msg}`;
          result.errors.push(errorMsg);
          instructorScheduleErrors++;
        }
      }

      debugLog(`Instructor schedules updated: ${instructorsUpdated} instructors, ${instructorScheduleErrors} errors`);
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const errorMsg = `Failed to update instructor schedules: ${msg}`;
      result.errors.push(errorMsg);
    }

    // Finalize logger and save to file
    await logger.finalize({
      // [IMPORT_LOGGER_REMOVE]
      success: result.errors.length === 0 || result.upserted + result.updated > 0,
      summary: `Imported ${result.total} sections: ${result.upserted} upserted, ${result.updated} updated, ${result.skipped} skipped, ${associationsResolved} associations resolved, ${instructorsUpdated} instructor schedules updated`,
      stats: { ...finalStats, associationsResolved, associationErrors, instructorsUpdated, instructorScheduleErrors },
    });

    return result;
  } catch (error) {
    // Catch any unexpected errors and ensure log is still written
    const errorMsg = `Unexpected error during import: ${error instanceof Error ? error.message : String(error)}`;
    result.errors.push(errorMsg);

    // Finalize logger even on error
    await logger.finalize({
      // [IMPORT_LOGGER_REMOVE]
      success: false,
      summary: "Import failed with unexpected error",
      stats: {
        total: result.total,
        upserted: result.upserted,
        updated: result.updated,
        skipped: result.skipped,
        errorCount: result.errors.length,
        warningCount: result.warnings.length,
      },
    });

    // Re-throw to let caller handle it
    throw error;
  }
}
