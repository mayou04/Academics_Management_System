/**
 * PDF.js-based parser for Course Offerings PDFs
 * Extracts text with x/y coordinates to handle fixed-width column layout
 */

import * as pdfjsLib from "pdfjs-dist/legacy/build/pdf.mjs";
import type { TextItem } from "pdfjs-dist/types/src/display/api";
import { Term } from "@app-types/enums";

// Type definitions for parsed output
//
// Column Content Expectations:
// - Days column: weekday letters (M, T, W, R, F, S, U), RECX combinations, APPT, FLEX
// - Time column: Time ranges (e.g., "12:30-01:50PM"), "TBA"
// - Building column: Building names, "ONLINE", "TBA"
// - Room column: Room numbers, "ONLINE", "TBA"
// - Instructor column: Instructor names, "TBA"
export type ParsedSection = {
  classNbr?: string; // 5 digits; if missing → use synthetic ID (1000000 + index)
  subject: string; // e.g., "CSE"
  courseNumber: string; // e.g., "416"
  title: string;
  component: "LEC" | "REC" | "LAB" | "SEM" | "TUT" | string;
  sectionCode: string; // "01","R04","L01","T03", etc.
  associatedSections?: string[]; // Array of ObjectIDs for associated REC/LAB sections
  meetings: Array<{
    days: Array<"M" | "T" | "W" | "R" | "F" | "S" | "U">;
    timeStart?: string; // "12:30PM" or "TBA"
    timeEnd?: string; // "01:50PM" or "TBA"
    dateStart: string;
    dateEnd: string;
    building?: string; // "FREY HALL" | "ONLINE" | undefined (when "TBA")
    room?: string; // "205" | "ONLINE" | undefined (when "TBA")
    instructors: string[]; // Excludes "TBA" entries; concatenates multiple instructors
  }>;
  notes?: string[];
  prereqRaw?: string[];
};

interface TextSpan {
  text: string;
  x: number;
  y: number;
}

interface Line {
  page: number; // Add page tracking
  y: number;
  spans: TextSpan[];
  fullText: string;
}

interface ColumnMap {
  classNbr: [number, number];
  cmp: [number, number];
  sct: [number, number];
  days: [number, number];
  time: [number, number];
  startDt: [number, number];
  endDt: [number, number];
  bldg: [number, number];
  room: [number, number];
  instructor: [number, number];
}

/**
 * Extract lines with x/y coordinates from PDF buffer
 */
export async function extractLinesWithXY(pdfBuffer: Buffer | Uint8Array): Promise<Line[]> {
  // pdfjs-dist requires a Uint8Array, not a Node Buffer. Convert if needed.
  const typedArray: Uint8Array = (() => {
    // If it's already Uint8Array, return a view over the same buffer (covers Buffer too)
    const u8 = pdfBuffer as Uint8Array;
    return new Uint8Array(u8.buffer, u8.byteOffset, u8.byteLength);
  })();

  const loadingTask = pdfjsLib.getDocument({
    data: typedArray,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0, // Suppress warnings
  });
  const pdf = await loadingTask.promise;

  console.log(`PDF loaded: ${pdf.numPages} pages`);

  const lines: Line[] = [];

  // Extract text from all pages
  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const textContent = await page.getTextContent();

    // Removed per-page logging for performance (was logging for every page in large PDFs)
    // console.log(`Page ${pageNum}: ${textContent.items.length} text items`);

    const pageSpans: TextSpan[] = [];
    for (const item of textContent.items) {
      const textItem = item as TextItem;
      if (!textItem.str.trim()) continue;

      // transform = [a, b, c, d, e, f] where e=x, f=y
      const x = textItem.transform[4];
      const y = textItem.transform[5];

      pageSpans.push({
        text: textItem.str,
        x,
        y,
      });
    }

    // Group spans into lines by y-coordinate (±2px tolerance)
    const lineMap = new Map<number, TextSpan[]>();

    for (const span of pageSpans) {
      let foundY: number | undefined;

      // Find existing line within ±2px
      for (const existingY of lineMap.keys()) {
        if (Math.abs(existingY - span.y) <= 2) {
          foundY = existingY;
          break;
        }
      }

      if (foundY === undefined) {
        foundY = span.y;
        lineMap.set(foundY, []);
      }

      lineMap.get(foundY)!.push(span);
    }

    // Convert to Line objects and sort spans by x
    const pageLines: Line[] = [];
    for (const [y, spans] of lineMap.entries()) {
      spans.sort((a, b) => a.x - b.x);
      const fullText = spans.map((s) => s.text).join(" ");
      pageLines.push({ page: pageNum, y, spans, fullText });
    }

    // Sort lines by y (descending, as PDF y goes bottom-to-top typically)
    pageLines.sort((a, b) => b.y - a.y);
    lines.push(...pageLines);
  }

  return lines;
}

/**
 * Detect semester term/year from the header text on the first page of the PDF.
 * Looks for a line like: "Schedule of Classes for Fall 2025 - ..."
 */
export async function detectSemesterFromPdfHeader(
  pdfBuffer: Buffer | Uint8Array,
): Promise<{ term: Term; year: number; label: string }> {
  const typedArray: Uint8Array = (() => {
    const u8 = pdfBuffer as Uint8Array;
    return new Uint8Array(u8.buffer, u8.byteOffset, u8.byteLength);
  })();

  const loadingTask = pdfjsLib.getDocument({
    data: typedArray,
    useSystemFonts: true,
    disableFontFace: true,
    verbosity: 0,
  });
  const pdf = await loadingTask.promise;
  const page = await pdf.getPage(1);
  const textContent = await page.getTextContent();

  // Build simple lines by y descending
  const spans: TextSpan[] = [];
  for (const item of textContent.items) {
    const textItem = item as TextItem;
    if (!textItem.str.trim()) continue;
    spans.push({ text: textItem.str, x: textItem.transform[4], y: textItem.transform[5] });
  }
  const lineMap = new Map<number, TextSpan[]>();
  for (const span of spans) {
    let foundY: number | undefined;
    for (const y of lineMap.keys()) {
      if (Math.abs(y - span.y) <= 2) {
        foundY = y;
        break;
      }
    }
    if (foundY === undefined) {
      foundY = span.y;
      lineMap.set(foundY, []);
    }
    lineMap.get(foundY)!.push(span);
  }
  const lines: string[] = [];
  for (const group of lineMap.values()) {
    group.sort((a, b) => a.x - b.x);
    lines.push(
      group
        .map((s) => s.text)
        .join(" ")
        .trim(),
    );
  }
  // Sort by y descending (top of page has larger y in PDF coordinates)
  // Filter to only include lines in the top portion of the page (y > 52.5, which is 105/2)
  // This ensures we're only looking at the header area
  const topLines = Array.from(lineMap.keys())
    .filter((y) => y > 52.5) // Only header region
    .sort((a, b) => b - a) // Highest y first (top of page)
    .map((y) => {
      const group = lineMap.get(y)!;
      const text = group
        .sort((a, b) => a.x - b.x)
        .map((s) => s.text)
        .join(" ")
        .trim();
      return text;
    });

  // Scan lines for the pattern
  // Examples:
  // "Schedule of Classes for Fall 2025 - Full Fall Semester Session"
  // "Schedule of Classes for Spring 2026 - Undergraduate Courses"
  // "Schedule of Classes for Summer 2025 - Session I"
  const headerText = topLines.join(" \n ");
  const rx = /Schedule\s+of\s+Classes\s+for\s+(Fall|Spring|Summer|Winter)\s+(20\d{2})(?:[^\n]*)/i;
  const m = headerText.match(rx);
  if (!m) {
    console.log("DEBUG: Top lines from PDF (y > 52.5):", topLines.slice(0, 10));
    console.log("DEBUG: Combined header text:", headerText.substring(0, 500));
    throw new Error(
      "Unable to detect semester from PDF header. Expected a line like 'Schedule of Classes for Fall 2025'.",
    );
  }

  const termRaw = m[1].toLowerCase();
  const year = parseInt(m[2], 10);

  // Attempt to refine Summer into Session I/II if mentioned
  let term: Term;
  if (termRaw === "fall") term = Term.FALL;
  else if (termRaw === "spring") term = Term.SPRING;
  else if (termRaw === "winter") term = Term.WINTER;
  else {
    // Summer: look for session hints
    const summerDetailRx = /(Session\s+I|Session\s+II|Summer\s+I|Summer\s+II)/i;
    const det = headerText.match(summerDetailRx)?.[1]?.toLowerCase();
    if (det?.includes("ii")) term = Term.SUMMER_II;
    else term = Term.SUMMER_I; // default to I if unspecified
  }

  const label = `${term} ${year}`;
  console.log(`Detected semester from PDF: ${label}`);
  return { term, year, label };
}

/**
 * Detect column banner and extract column x-positions for a specific page
 */
function detectColumnMapOnPage(lines: Line[]): ColumnMap | null {
  const banner = lines.find((l) => {
    const text = l.fullText.toLowerCase();
    return (
      text.includes("cls nbr") &&
      text.includes("cmp") &&
      text.includes("sct") &&
      text.includes("days") &&
      text.includes("time") &&
      text.includes("instructor")
    );
  });

  if (!banner) return null;

  // Find the x of each column label (label may be split across spans)
  const findX = (needles: readonly string[]): number | undefined => {
    const lowerSpans = banner.spans.map((s) => ({ ...s, text: s.text.toLowerCase().trim() }));
    for (let i = 0; i < lowerSpans.length; i++) {
      const s = lowerSpans[i];
      for (const needle of needles) {
        if (s.text === needle || s.text.includes(needle)) return s.x;
      }
    }
    return undefined;
  };

  const labels = [
    { key: "classNbr", needles: ["cls", "cls nbr"] },
    { key: "cmp", needles: ["cmp"] },
    { key: "sct", needles: ["sct"] },
    { key: "days", needles: ["days"] },
    { key: "time", needles: ["time"] },
    { key: "startDt", needles: ["start_dt", "start", "start dt"] },
    { key: "endDt", needles: ["end_dt", "end", "end dt"] },
    { key: "bldg", needles: ["bldg"] },
    { key: "room", needles: ["room"] },
    { key: "instructor", needles: ["instructor"] },
  ] as const;

  const points: Array<{ key: keyof ColumnMap; x: number }> = [];
  for (const label of labels) {
    const x = findX(label.needles);
    if (x !== undefined) points.push({ key: label.key as keyof ColumnMap, x });
  }

  if (points.length < labels.length) return null;

  // sort column by x and define ranges
  points.sort((a, b) => a.x - b.x);
  const gap = 6; // px
  const map: Partial<ColumnMap> = {};
  for (let i = 0; i < points.length; i++) {
    const x0 = points[i].x;
    const x1 = i < points.length - 1 ? points[i + 1].x - gap : Number.POSITIVE_INFINITY;

    // Special handling for misaligned columns (measured from Photoshop)
    // Building: header at 444, data at 429.5 → 14.5px offset
    // Instructor: header at 545, data at 537 → 8px offset
    if (points[i].key === "bldg") {
      // Building column - data appears ~14.5px left of header
      map[points[i].key] = [x0 - 15, x1] as [number, number];
    } else if (points[i].key === "instructor") {
      // Instructor column - data appears ~8px left of header
      map[points[i].key] = [x0 - 9, x1] as [number, number];
    } else if (points[i].key === "room") {
      // Room column - narrow the range to avoid capturing instructor
      // Room header at 499, instructor data starts at 537 → max width should be less than 38px
      // Use 30px to leave a gap
      map[points[i].key] = [x0, Math.min(x1, x0 + 30)] as [number, number];
    } else {
      map[points[i].key] = [x0, x1] as [number, number];
    }
  }

  return map as ColumnMap;
}

/**
 * Check if a line looks like a section line (contains 5-digit CRN and component)
 */
function looksLikeSectionLine(line: Line): boolean {
  const txt = line.fullText;
  return /\b\d{5}\b/.test(txt) && /\b(LEC|REC|LAB|SEM|TUT)\b/.test(txt);
}

/**
 * Infer column map from sample section lines when banner is not available
 */
function inferColumnMapFromSamples(lines: Line[]): ColumnMap | null {
  const samples = lines.filter(looksLikeSectionLine).slice(0, 5);
  if (!samples.length) return null;

  const pickX = (line: Line, rx: RegExp): number | undefined => {
    for (const span of line.spans) {
      if (rx.test(span.text)) return span.x;
    }
    return undefined;
  };

  // derive typical x's across samples
  const xs = {
    classNbr: samples.map((l) => pickX(l, /\b\d{5}\b/)).filter((x): x is number => x !== undefined),
    cmp: samples.map((l) => pickX(l, /\b(LEC|REC|LAB|SEM|TUT)\b/)).filter((x): x is number => x !== undefined),
    date: samples.map((l) => pickX(l, /\b\d{2}-[A-Z]{3}-\d{4}\b/)).filter((x): x is number => x !== undefined),
  };

  if (!xs.classNbr.length || !xs.cmp.length || !xs.date.length) return null;

  const avg = (arr: number[]) => arr.reduce((a, b) => a + b, 0) / arr.length;

  const classX = avg(xs.classNbr);
  const cmpX = avg(xs.cmp);
  const startX = avg(xs.date);

  // Heuristic widths based on precise measurements (divided by 2 for PDF coordinates)
  // For reference and backup if banner detection fails.
  // Building: header 444, data 429.5 → start 15px earlier
  // Instructor: header 545, data 537 → start 8px earlier
  // Room: header 499, instructor data 537 → max width 30px to avoid overlap
  const map: ColumnMap = {
    classNbr: [classX, cmpX - 6],
    cmp: [cmpX, cmpX + 60],
    sct: [cmpX + 60, cmpX + 120],
    days: [cmpX + 120, cmpX + 180],
    time: [cmpX + 180, startX - 6],
    startDt: [startX, startX + 90],
    endDt: [startX + 90, startX + 180],
    bldg: [startX + 165, startX + 285], // Adjusted: start earlier for data at 429.5 (vs header 444)
    room: [startX + 260, startX + 290], // Narrowed: max 30px width to avoid instructor (starts at ~537)
    instructor: [startX + 292, Number.POSITIVE_INFINITY], // Adjusted: start earlier for data at 537 (vs header 545)
  };

  return map;
}

/**
 * Extract text from a specific column range
 */
function extractColumn(line: Line, colRange: [number, number]): string {
  const [xStart, xEnd] = colRange;
  // Use a small tolerance (0.1px) to handle floating-point precision issues
  const tolerance = 0.1;
  const relevantSpans = line.spans.filter((s) => s.x >= xStart - tolerance && s.x < xEnd);
  return relevantSpans
    .map((s) => s.text)
    .join(" ")
    .trim();
}

/**
 * Clean instructor name by removing pronoun indicators in parentheses
 * Examples:
 *   "Kristina Lucenko (she" → "Kristina Lucenko"
 *   "John Doe (he/him)" → "John Doe"
 *   "Jane Smith (they/them)" → "Jane Smith"
 */
function cleanInstructorName(name: string): string {
  if (!name || name === "TBA") return name;

  // Remove pronoun indicators starting with (
  // Handles both complete "(she/her)" and truncated "(she" due to column width limits
  return name.replace(/\s*\(.*$/, "").trim();
}

/**
 * Parse date from DD-MMM-YYYY format to ISO YYYY-MM-DD
 */
function parseDate(dateStr: string): string {
  const months: Record<string, string> = {
    JAN: "01",
    FEB: "02",
    MAR: "03",
    APR: "04",
    MAY: "05",
    JUN: "06",
    JUL: "07",
    AUG: "08",
    SEP: "09",
    OCT: "10",
    NOV: "11",
    DEC: "12",
  };

  const match = dateStr.match(/(\d{2})-([A-Z]{3})-(\d{4})/);
  if (!match) return dateStr;

  const [, day, month, year] = match;
  const monthNum = months[month] || "01";
  return `${year}-${monthNum}-${day}`;
}

/**
 * Parse days string into array of day letters
 * Supported formats:
 *  - Standard: "MWF", "TR", "MTWRF", etc.
 *  - With weekends: "MTWRFS", "U" (Sunday), "S" (Saturday)
 *  - Glued tokens: "RECT" (REC + T), "RECR" (REC + R), "RECF" (REC + F), etc.
 *  - Special: "APPT", "FLEX" → empty array
 *
 * NOTE: Days column NEVER contains "TBA" or "ONLINE"
 *       - "TBA" only appears in: Time, Building, Room, Instructor columns
 *       - "ONLINE" only appears in: Building, Room columns
 */
function parseDays(daysStr: string): Array<"M" | "T" | "W" | "R" | "F" | "S" | "U"> {
  const days: Array<"M" | "T" | "W" | "R" | "F" | "S" | "U"> = [];

  // Special cases in Days column: APPT, FLEX
  // Days column NEVER contains "TBA" or "ONLINE"
  if (daysStr === "APPT" || daysStr === "FLEX") {
    return days; // Empty for special cases
  }

  // Handle glued tokens like RECT, RECR, RECF, RECM, RECTW, etc.
  // Examples: "RECT" → REC + T, "RECMWF" → REC + MWF
  if (daysStr.startsWith("REC")) {
    const remainder = daysStr.substring(3);
    if (remainder.length > 0) {
      // Parse the remainder as day letters
      return parseDays(remainder);
    }
    // If just "REC" with no days, return empty (FLEX-like behavior)
    return days;
  }

  // Parse regular day letters
  let remaining = daysStr;
  while (remaining.length > 0) {
    if (remaining.startsWith("M")) {
      days.push("M");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("T")) {
      days.push("T");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("W")) {
      days.push("W");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("R")) {
      days.push("R");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("F")) {
      days.push("F");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("S")) {
      days.push("S");
      remaining = remaining.slice(1);
    } else if (remaining.startsWith("U")) {
      days.push("U");
      remaining = remaining.slice(1);
    } else {
      remaining = remaining.slice(1); // Skip unknown character
    }
  }

  return days;
}

/**
 * Parse time string like "12:30-01:50PM" into start/end times
 */
function parseTime(timeStr: string): { timeStart?: string; timeEnd?: string } {
  if (timeStr === "TBA" || !timeStr) {
    return {};
  }

  const match = timeStr.match(/(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})(AM|PM)/);
  if (!match) {
    return {};
  }

  const [, startHour, startMin, endHour, endMin, period] = match;

  // Determine periods (handle cases like 11:00-12:20PM = 11AM-12:20PM)
  let startPeriod = period;
  let endPeriod = period;

  if (period === "PM" && Number(startHour) === 11) {
    startPeriod = "AM";
  }

  return {
    timeStart: `${startHour}:${startMin}${startPeriod}`,
    timeEnd: `${endHour}:${endMin}${endPeriod}`,
  };
}

/**
 * Main parser function
 */
export async function parseSchedulePdf(pdfBuffer: Buffer): Promise<ParsedSection[]> {
  console.log("Starting PDF parsing...");
  const lines = await extractLinesWithXY(pdfBuffer);

  // Detect the column map by searching the column-banner on the first 3 pages
  const pages = Array.from(new Set(lines.map((l) => l.page))).sort((a, b) => a - b);
  let columnMap: ColumnMap | null = null;

  for (const p of pages.slice(0, 3)) {
    const pageLines = lines.filter((l) => l.page === p);
    columnMap = detectColumnMapOnPage(pageLines);
    if (columnMap) {
      console.log(`Detected column map from page ${p} (will use for all pages):`, {
        classNbr: columnMap.classNbr,
        cmp: columnMap.cmp,
        sct: columnMap.sct,
        days: columnMap.days,
        time: columnMap.time,
        startDt: columnMap.startDt,
        endDt: columnMap.endDt,
        bldg: columnMap.bldg,
        room: columnMap.room,
        instructor: columnMap.instructor,
      });
      break;
    }
  }

  // Fallback: If no header found, infer from hardcoded sample section lines across all pages
  if (!columnMap) {
    console.log("No column header found, inferring from sample section lines...");
    columnMap = inferColumnMapFromSamples(lines);
    if (columnMap) {
      console.log("Inferred column map from samples:", {
        classNbr: columnMap.classNbr,
        cmp: columnMap.cmp,
        sct: columnMap.sct,
        days: columnMap.days,
        time: columnMap.time,
        startDt: columnMap.startDt,
        endDt: columnMap.endDt,
        bldg: columnMap.bldg,
        room: columnMap.room,
        instructor: columnMap.instructor,
      });
    }
  }

  if (!columnMap) {
    throw new Error("Unable to detect column positions from PDF. No header or sample section lines found.");
  }

  const sections: ParsedSection[] = [];
  let currentCourse: Partial<ParsedSection> | null = null;
  let lastSection: ParsedSection | null = null;

  // State tracking for complex section relationships
  let lastCourseKey = ""; // Track course across pages (e.g., "CSE220")
  let lastCourseTitle = ""; // Track course title across pages

  // ASSOCIATED SECTIONS: Stack-based tracking for header sections (no CRN)
  // Header sections (no class number) are stored with synthetic IDs starting at 1000000
  let syntheticIdCounter = 1; // Will be prefixed with 1000000
  let headerStack: ParsedSection[] = []; // LIFO stack of header sections for current course

  for (const line of lines) {
    // Use the single columnMap detected earlier for all lines
    const text = line.fullText.trim();
    if (!text) continue;

    // TODO: are these redundant with earlier checks?
    // Skip page headers/footers
    if (
      text.includes("Undergraduate Courses") ||
      text.includes("State University") ||
      text.includes("Schedule of Classes") ||
      text.includes("Statements herein") ||
      text.match(/^[_-]{5,}$/) ||
      text.includes("Cls Nbr Cmp SCT")
    ) {
      continue;
    }

    // Department header: "Computer Science (CSE) Courses"
    const deptMatch = text.match(/^(.+?)\s*\(([A-Z]{2,4})\)\s*Courses$/);
    if (deptMatch) {
      continue;
    }

    // Course header: "CSE 305 G Principles of Database Systems Credit(s): 3 SBC: ..."\
    // When a new course header is found, reset currentCourse and headerStack
    const courseMatch = text.match(/^([A-Z]{2,4})\s*(\d{2,3})[A-Z]?\s+(.+?)Credit\(s\):\s*(\d+|[\d\s]to[\d\s])/i);
    if (courseMatch) {
      const [, subject, number, titlePart] = courseMatch;
      const title = titlePart.replace(/[A-Z]+\s*$/, "").trim(); // Remove trailing designation letters

      // Track course across pages
      lastCourseKey = `${subject}${number}`;
      lastCourseTitle = title;

      // ASSOCIATED SECTIONS: Reset header stack for new course
      // console.log(`\n[COURSE HEADER] ${subject} ${number} - ${title}`);
      // console.log(
      //   `  → Clearing headerStack (was: [${headerStack.map((s) => `${s.component} ${s.sectionCode}`).join(", ")}])`,
      // );
      headerStack = [];

      currentCourse = {
        subject,
        courseNumber: number,
        title,
        notes: [],
        prereqRaw: [],
        meetings: [],
      };
      continue;
    }

    // Check for section components FIRST (before metadata)
    // Section row: starts with 5-digit class number OR is a section line without CRN
    const classNbrText = extractColumn(line, columnMap.classNbr);
    const isClassNbrLine = /^\d{5}$/.test(classNbrText);

    // Check if this is a section line (has component + section code) even without CRN
    const component = extractColumn(line, columnMap.cmp);
    const sectionCode = extractColumn(line, columnMap.sct);
    const isSectionLine =
      component &&
      sectionCode &&
      (component === "LEC" || component === "REC" || component === "LAB" || component === "SEM" || component === "TUT");

    // Full-line metadata (Note, Prerequisite, etc.) and their continuations
    // ONLY process as metadata if NOT a section line
    if (!isSectionLine && !isClassNbrLine) {
      const isMetadataStart = text.match(
        /^(Note|Prerequisite|Advisory Prerequisite|Pre- or corequisite|Corequisite|Offered as):/i,
      );

      // Check if this line has meeting/instructor data (potential continuation line for a section)
      const daysStr = extractColumn(line, columnMap.days);
      const instructorText = extractColumn(line, columnMap.instructor);
      const hasMeetingData = daysStr || instructorText;

      const isMetadataContinuation =
        currentCourse &&
        text.length > 0 &&
        !hasMeetingData && // NOT a meeting/instructor continuation line
        !text.match(/^([A-Z]{2,4})\s*(\d{2,3})[A-Z]?\s+(.+?)Credit\(s\):/i) && // Not a course header
        !text.includes("Cls Nbr") && // Not a column header
        !text.match(/^[_-]{5,}$/) && // Not a separator
        !text.includes("Undergraduate Courses") && // Not page header
        ((currentCourse.prereqRaw && currentCourse.prereqRaw.length > 0) || // Continuing prereq
          (currentCourse.notes && currentCourse.notes.length > 0)); // Continuing note

      if (isMetadataStart || isMetadataContinuation) {
        if (currentCourse) {
          if (isMetadataStart) {
            if (text.match(/^Note:/i)) {
              if (!currentCourse.notes) currentCourse.notes = [];
              currentCourse.notes.push(text.substring(text.indexOf(":") + 1).trim());
            } else if (text.match(/Prerequisite/i)) {
              if (!currentCourse.prereqRaw) currentCourse.prereqRaw = [];
              currentCourse.prereqRaw.push(text);
            }
          } else if (isMetadataContinuation) {
            // Continuation of prerequisite text
            if (currentCourse.prereqRaw && currentCourse.prereqRaw.length > 0) {
              const lastIndex = currentCourse.prereqRaw.length - 1;
              currentCourse.prereqRaw[lastIndex] += " " + text.trim();
            }
            // Continuation of note text
            else if (currentCourse.notes && currentCourse.notes.length > 0) {
              const lastIndex = currentCourse.notes.length - 1;
              currentCourse.notes[lastIndex] += " " + text.trim();
            }
          }
        }
        continue;
      }
    }

    // Cross-page course recovery
    // If we have a section line but no currentCourse, try to recover from lastCourseKey
    if ((isClassNbrLine || isSectionLine) && !currentCourse && lastCourseKey) {
      const subjectMatch = lastCourseKey.match(/^[A-Z]+/);
      const numberMatch = lastCourseKey.match(/\d+$/);

      if (subjectMatch && numberMatch) {
        // Removed per-recovery logging for performance
        // console.log(`  Recovering course context from previous page: ${lastCourseKey}`);
        currentCourse = {
          subject: subjectMatch[0],
          courseNumber: numberMatch[0],
          title: lastCourseTitle || "Continued from previous page",
          notes: [],
          prereqRaw: [],
          meetings: [],
        };
      }
    }

    // Handle section lines (with or without CRN)
    if (isSectionLine && currentCourse) {
      // Extract all columns
      const daysStr = extractColumn(line, columnMap.days);
      const timeStr = extractColumn(line, columnMap.time);
      const startDtStr = extractColumn(line, columnMap.startDt);
      const endDtStr = extractColumn(line, columnMap.endDt);
      const building = extractColumn(line, columnMap.bldg);
      const room = extractColumn(line, columnMap.room);
      const instructor = extractColumn(line, columnMap.instructor);

      // Handle glued component+day (e.g., "RECT" or "RECR")
      let actualComponent = component;
      let actualDays = daysStr;

      if (component.match(/^(REC|LAB|LEC)(T|R|M|W|F)$/)) {
        actualComponent = component.substring(0, 3);
        actualDays = component.substring(3) + daysStr;
      }

      const days = parseDays(actualDays);
      const { timeStart, timeEnd } = parseTime(timeStr);
      const dateStart = parseDate(startDtStr);
      const dateEnd = parseDate(endDtStr);

      // Prepare meeting data
      const meetingData = {
        days,
        timeStart,
        timeEnd,
        dateStart,
        dateEnd,
        building: building === "TBA" ? undefined : building,
        room: room === "TBA" ? undefined : room,
        instructors: instructor && instructor !== "TBA" ? [cleanInstructorName(instructor)] : [],
      };

      // CASE 1: Section WITHOUT CRN (header section)
      if (!isClassNbrLine) {
        const syntheticId = `${1000000 + syntheticIdCounter++}`;
        const headerSection: ParsedSection = {
          ...currentCourse,
          classNbr: syntheticId,
          component: actualComponent,
          sectionCode,
          meetings: [meetingData],
          associatedSections: [],
        } as ParsedSection;

        // RULE: Stack replacement based on component matching
        // - If component is LEC → replace entire stack (new lecture section)
        // - If component matches top of stack → replace top (e.g., REC 02 replaces REC 01)
        // - Otherwise → push to stack (e.g., REC pushed onto LEC stack)
        // This creates hierarchy like [LEC, REC] where LABs→REC, REC→LEC

        // Determine parent BEFORE updating stack
        let parentToLinkTo: ParsedSection | null = null;
        if (actualComponent === "LEC") {
          // LEC always replaces entire stack (new top-level section) - no parent
          parentToLinkTo = null;
        } else if (headerStack.length > 0 && headerStack[headerStack.length - 1].component === actualComponent) {
          // Same component type → replace top of stack
          // Link to the parent BELOW the top (if exists), not the top being replaced
          if (headerStack.length > 1) {
            parentToLinkTo = headerStack[headerStack.length - 2];
          } else {
            parentToLinkTo = null;
          }
        } else {
          // Different component → push to stack
          // Link to current top (will remain as parent after push)
          if (headerStack.length > 0) {
            parentToLinkTo = headerStack[headerStack.length - 1];
          } else {
            parentToLinkTo = null;
          }
        }

        // Link to parent
        if (parentToLinkTo) {
          if (!parentToLinkTo.associatedSections) {
            parentToLinkTo.associatedSections = [];
          }
          parentToLinkTo.associatedSections.push(syntheticId);
        }

        // Update stack
        if (actualComponent === "LEC") {
          // LEC always replaces entire stack (new top-level section)
          // console.log(`  ✓ LEC detected → REPLACE entire stack`);
          headerStack = [headerSection];
        } else if (headerStack.length > 0 && headerStack[headerStack.length - 1].component === actualComponent) {
          // Same component type → replace top of stack (e.g., REC 02 replaces REC 01)
          // console.log(`  ✓ Same component (${actualComponent}) → REPLACE top of stack`);
          headerStack[headerStack.length - 1] = headerSection;
        } else {
          // Different component → push to stack (e.g., REC pushes onto LEC)
          // console.log(`  ✓ Different component → PUSH to stack`);
          headerStack.push(headerSection);
        }

        // console.log(`  Stack AFTER:  [${headerStack.map((s) => `${s.component} ${s.sectionCode}`).join(", ")}]`);

        sections.push(headerSection);
        lastSection = headerSection;
      }
      // CASE 2: Section WITH CRN (actual sections)
      else {
        // FEATURE 1: Check if this class number already exists (multi-meeting/hybrid case)
        let section = sections.find((s) => s.classNbr === classNbrText);

        if (!section) {
          // Create new section
          section = {
            ...currentCourse,
            classNbr: classNbrText,
            component: actualComponent,
            sectionCode,
            meetings: [],
            associatedSections: [],
          } as ParsedSection;
          sections.push(section);
          //   console.log(
          //     `\n[CRN SECTION] ${currentCourse.subject} ${currentCourse.courseNumber} - ${actualComponent} ${sectionCode} (CRN: ${classNbrText})`,
          //   );
          // } else {
          //   console.log(`\n[MULTI-MEETING] Adding meeting to existing CRN: ${classNbrText}`);
        }

        // Add meeting to the section
        section.meetings.push(meetingData);

        // ASSOCIATED SECTIONS: Link to parent (top of stack) if exists
        // Only REC/LAB/SEM/TUT sections link to parents
        // LEC sections with CRN are standalone and don't interact with the stack at all
        if (
          actualComponent === "REC" ||
          actualComponent === "LAB" ||
          actualComponent === "SEM" ||
          actualComponent === "TUT"
        ) {
          if (headerStack.length > 0) {
            const parent = headerStack[headerStack.length - 1];
            if (!parent.associatedSections) {
              parent.associatedSections = [];
            }
            parent.associatedSections.push(classNbrText);
            //   console.log(`  → Linked to parent: ${parent.component} ${parent.sectionCode} (${parent.classNbr})`);
            //   console.log(`  → Current stack: [${headerStack.map((s) => `${s.component} ${s.sectionCode}`).join(", ")}]`);
            // } else {
            //   console.log(`  ⚠ No parent in stack (orphaned ${actualComponent})`);
          }
          // DON'T clear stack - next section also links to same parent
        } else if (actualComponent === "LEC") {
          // LEC with CRN is a standalone section - it doesn't modify the stack
          // console.log(`  ✓ LEC with CRN (standalone section, stack unchanged)`);
        }

        lastSection = section;
      }
    }
    // Continuation line without ClassNbr and without component/section
    // This can be either:
    // 1. Additional meeting for the same section (has days/time/location)
    // 2. Additional instructor for the last meeting (only has instructor)
    // 3. Same meeting as last one but with different instructor (duplicate meeting data)
    else if (lastSection && !isClassNbrLine && !isSectionLine && classNbrText === "") {
      const daysStr = extractColumn(line, columnMap.days);
      const timeStr = extractColumn(line, columnMap.time);
      const startDtStr = extractColumn(line, columnMap.startDt);
      const endDtStr = extractColumn(line, columnMap.endDt);
      const building = extractColumn(line, columnMap.bldg);
      const room = extractColumn(line, columnMap.room);
      const instructorText = extractColumn(line, columnMap.instructor);

      // Check if this line has meeting data (not just instructor)
      const hasMeetingData = daysStr || timeStr || startDtStr || building;

      if (hasMeetingData) {
        // Parse the meeting data from this line
        const days = parseDays(daysStr);
        const { timeStart, timeEnd } = parseTime(timeStr);
        const dateStart = parseDate(startDtStr);
        const dateEnd = parseDate(endDtStr);
        const bldg = building === "TBA" ? undefined : building;
        const rm = room === "TBA" ? undefined : room;

        // Check if this matches the last meeting (same time/location, just different instructor)
        const lastMeeting = lastSection.meetings[lastSection.meetings.length - 1];
        const isSameMeeting =
          lastMeeting &&
          JSON.stringify(lastMeeting.days) === JSON.stringify(days) &&
          lastMeeting.timeStart === timeStart &&
          lastMeeting.timeEnd === timeEnd &&
          lastMeeting.building === bldg &&
          lastMeeting.room === rm;

        if (isSameMeeting) {
          // This is the same meeting with a different instructor - add instructor to existing meeting
          if (instructorText && instructorText !== "TBA") {
            lastMeeting.instructors.push(cleanInstructorName(instructorText));
            // console.log(
            //   `  [CONTINUATION-SAME-MEETING] Added instructor "${cleanInstructorName(instructorText)}" to existing meeting`,
            // );
          }
        } else {
          // This is a new meeting for the same section
          const meetingData = {
            days,
            timeStart,
            timeEnd,
            dateStart,
            dateEnd,
            building: bldg,
            room: rm,
            instructors: instructorText && instructorText !== "TBA" ? [cleanInstructorName(instructorText)] : [],
          };

          lastSection.meetings.push(meetingData);
          // console.log(
          //   `  [CONTINUATION-NEW-MEETING] Added new meeting to ${lastSection.component} ${lastSection.sectionCode} (${lastSection.classNbr})`,
          // );
        }
      } else if (instructorText && instructorText !== "TBA" && lastSection.meetings.length > 0) {
        // This line only has an instructor - add to the last meeting
        const lastMeeting = lastSection.meetings[lastSection.meetings.length - 1];
        lastMeeting.instructors.push(cleanInstructorName(instructorText));
        // console.log(
        //   `  [CONTINUATION-INSTRUCTOR] Added instructor "${cleanInstructorName(instructorText)}" to ${lastSection.component} ${lastSection.sectionCode} (${lastSection.classNbr})`,
        // );
      }
    }
  }
  // Return ALL sections (including header sections with synthetic IDs)
  return sections.filter((s) => s.classNbr); // Only return sections with valid class numbers (including synthetic)
}
