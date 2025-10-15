/**
 * Schedule import orchestrator
 * Handles: purge → parse → group/merge → upsert
 */

import { CourseSection } from "@/db/course.schema";
import { parseSchedulePdf } from "./parser-pdfjs";
import { mapParsedSectionToDocument, groupSectionsByClassNbr } from "./schedule.mapper";
import type { ParsedSection } from "./parser-pdfjs";

export interface ImportOptions {
  /** Semester ID to import into */
  semesterId: number;

  /** PDF buffer to parse */
  pdfBuffer: Buffer;

  /** Optional: filter by subject codes (e.g., ["CSE", "AMS"]) */
  subjects?: string[];

  /** If true, delete existing sections for this semester before import */
  replaceExisting?: boolean;

  /** If true and replaceExisting is true, only delete sections for filtered subjects */
  replaceOnlyFilteredSubjects?: boolean;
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
  const { semesterId, pdfBuffer, subjects, replaceExisting = false, replaceOnlyFilteredSubjects = true } = options;

  const result: ImportResult = {
    total: 0,
    upserted: 0,
    updated: 0,
    skipped: 0,
    errors: [],
    warnings: [],
  };

  console.log("Starting PDF schedule import:", {
    semesterId,
    bufferSize: pdfBuffer.length,
    subjects: subjects?.join(", ") || "all",
    replaceExisting,
  });

  // Step 1: Purge existing sections if requested
  if (replaceExisting) {
    const deleteQuery: Record<string, unknown> = { semester: semesterId };

    if (replaceOnlyFilteredSubjects && subjects && subjects.length > 0) {
      // Delete only sections for filtered subjects
      const coursePatterns = subjects.map((subj) => new RegExp(`^${subj}\\d+$`, "i"));
      deleteQuery.course = { $in: coursePatterns };

      console.log(`Deleting existing sections for semester ${semesterId} and subjects: ${subjects.join(", ")}`);
    } else {
      console.log(`Deleting all existing sections for semester ${semesterId}`);
    }

    const deleteResult = await CourseSection.deleteMany(deleteQuery);
    console.log(`Deleted ${deleteResult.deletedCount} existing sections`);
  }

  // Step 2: Parse PDF
  let parsedSections: ParsedSection[];
  try {
    parsedSections = await parseSchedulePdf(pdfBuffer);
    console.log(`Parsed ${parsedSections.length} sections from PDF`);
  } catch (error) {
    result.errors.push(`PDF parsing failed: ${error instanceof Error ? error.message : String(error)}`);
    return result;
  }

  // Step 3: Filter by subjects if specified
  if (subjects && subjects.length > 0) {
    const subjectSet = new Set(subjects.map((s) => s.toUpperCase()));
    const beforeCount = parsedSections.length;
    parsedSections = parsedSections.filter((s) => subjectSet.has(s.subject.toUpperCase()));
    console.log(
      `Filtered to ${parsedSections.length} sections (from ${beforeCount}) for subjects: ${subjects.join(", ")}`,
    );
  }

  // Step 4: Group by class number to handle multi-meeting sections
  const groupedSections = groupSectionsByClassNbr(parsedSections);
  console.log(`Grouped into ${groupedSections.size} unique sections`);

  result.total = groupedSections.size;

  // Step 5: Process in batches
  const BATCH_SIZE = 100;
  const sectionArray = Array.from(groupedSections.values());

  for (let batchStart = 0; batchStart < sectionArray.length; batchStart += BATCH_SIZE) {
    const batchEnd = Math.min(batchStart + BATCH_SIZE, sectionArray.length);
    const batch = sectionArray.slice(batchStart, batchEnd);

    console.log(
      `Processing batch ${Math.floor(batchStart / BATCH_SIZE) + 1}/${Math.ceil(sectionArray.length / BATCH_SIZE)} ` +
        `(${batchStart + 1}-${batchEnd} of ${sectionArray.length})`,
    );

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

        // Upsert section
        const updateResult = await CourseSection.updateOne(
          { _id: classNbr },
          {
            $setOnInsert: { _id: classNbr },
            $set: data,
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

  console.log("Import complete:", {
    total: result.total,
    upserted: result.upserted,
    updated: result.updated,
    skipped: result.skipped,
    errors: result.errors.length,
    warnings: result.warnings.length,
  });

  return result;
}
