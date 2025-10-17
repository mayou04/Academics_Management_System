// // Import the internal implementation to avoid pdf-parse's debug mode in index.js
// // which tries to read a non-existent test PDF when module.parent is undefined under ESM/tsx.
// import pdfParse from "pdf-parse/lib/pdf-parse.js";
// import { StatusCodes } from "http-status-codes";
// import { ServiceResponse } from "@/utils/serviceResponse";
// import { Course, CourseSection, Location } from "@/db/course.schema";
// import { User } from "@/db/user.schema";
// import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus } from "@app-types/enums";

// // Minimal parser for SBU UGRD schedule PDFs (best-effort; accepts unknown instructors)
// // Expected to extract: classNumber, course code (e.g., CSE 214), sectionNumber, type, capacity, instructor name
// //
// // PDF Format Notes (from PDF_format_explaintion.csv):
// // - Days column: Contains M/T/W/TH/F/S combinations, APPT, or FLEX (NEVER "ONLINE")
// // - Building/Room columns: Can contain actual locations, "TBA", or "ONLINE"
// // - Multiple instructors: When multiple lines share the same 5-digit class number with identical
// //   Days/Time/Location, it means multiple instructors are teaching together (each line has different instructor)
// //
// // Instructor matching: Attempts to link instructor names from PDFs to User records by name (case-insensitive)
// // - If no instructor found: warning issued, section created without instructor
// // - If multiple instructors with same name: warning issued, first match used
// // - If exact match found: instructor linked to section
// // We will rely on regex patterns commonly found in such PDFs. This is a heuristic, not exact.
// //
// // [ ] Future enhancements might be needed:
// // 1. Parse and store individual course start/end dates from PDF (e.g., "25-AUG-2025" to "18-DEC-2025")
// //    Currently assumes all courses follow semester schedule
// // 2. Handle courses with irregular schedules or breaks within semester
// // 3. Support courses with different start/end dates than standard semester
// //
// //
// // CURRENT ASSUMPTIONS:
// // - All courses in a semester have same start/end dates
// // - No irregular schedules or mid-semester breaks
// // - timeStart/timeEnd store only daily meeting times (e.g., 12:30 PM - 1:50 PM)

// // Room capacity interface matching rooms1.yaml format
// interface RoomCapacityData {
//   rooms: Array<{
//     building: string;
//     room: string;
//     capacity: number;
//   }>;
// }

// // Cache for room capacity data to avoid re-querying database
// let roomCapacityCache: RoomCapacityData | null = null;

// async function loadRoomCapacities(): Promise<RoomCapacityData> {
//   if (roomCapacityCache) {
//     return roomCapacityCache;
//   }

//   // Read room capacities from database (populated by Room Capacities Import feature)
//   try {
//     const locations = await Location.find({}, { building: 1, room: 1, capacity: 1 }).exec();
//     roomCapacityCache = {
//       rooms: locations.map((loc) => ({
//         building: loc.building,
//         room: loc.room,
//         capacity: loc.capacity,
//       })),
//     };
//     console.log(`Loaded ${roomCapacityCache.rooms.length} room capacities from database`);
//     return roomCapacityCache;
//   } catch (error) {
//     console.warn("Could not load room capacities from database, using default capacity of 20:", error);
//     return { rooms: [] };
//   }
// }

// async function calculateCapacity(
//   building?: string,
//   room?: string,
// ): Promise<{ capacity: number; waitlistCapacity: number }> {
//   const DEFAULT_CAPACITY = 20;

//   if (!building || !room) {
//     const capacity = DEFAULT_CAPACITY;
//     return {
//       capacity,
//       waitlistCapacity: Math.floor(capacity * 0.2), // 20% of class capacity
//     };
//   }

//   const roomData = await loadRoomCapacities();
//   const foundRoom = roomData.rooms.find((r) => r.building.toLowerCase() === building.toLowerCase() && r.room === room);

//   const capacity = foundRoom ? foundRoom.capacity : DEFAULT_CAPACITY;
//   return {
//     capacity,
//     waitlistCapacity: Math.floor(capacity * 0.2), // 20% of class capacity
//   };
// }

// // Find a Location document based on building and room
// // Note: Locations should already exist in database from Room Capacities Import
// async function findLocation(building: string, room: string): Promise<string | undefined> {
//   if (!building || !room) {
//     return undefined;
//   }

//   try {
//     // Try to find existing location
//     const location = await Location.findOne({ building, room });

//     if (location) {
//       return location._id.toString();
//     }

//     // Location not found - this means it's not in the room capacity database
//     // This is expected for rooms not in the YAML file
//     console.log(`Location not in database: ${building} ${room} (will use default capacity)`);
//     return undefined;
//   } catch (error) {
//     console.warn(`Failed to find location ${building} ${room}:`, error);
//     return undefined;
//   }
// }

// interface ParsedSectionRow {
//   id: number; // 5-digit class number
//   course: string; // e.g., CSE214
//   sectionNumber?: number;
//   capacity?: number;
//   waitlistCapacity?: number;
//   weekdays?: DayOfWeek[];
//   timeStart?: Date;
//   timeEnd?: Date;
//   instructionMode?: InstructionMode;
//   instructorName?: string;
//   room?: string;
//   building?: string;
//   type?: CourseSectionType;
//   associatedSections?: number[]; // Array of 5-digit class numbers
// }

// async function parseScheduleText(text: string): Promise<ParsedSectionRow[]> {
//   const lines = text
//     .split(/\r?\n/)
//     .map((l) => l.trim())
//     .filter(Boolean);
//   const results: ParsedSectionRow[] = [];

//   console.log("Parsing lines:", {
//     totalLines: lines.length,
//     sampleLines: lines.slice(0, 20),
//   });

//   // State machine to track current course context
//   let currentCourse = "";
//   let currentDepartment = "";

//   // Helper functions to eliminate duplication
//   function parseDays(daysStr: string): DayOfWeek[] {
//     const weekdays: DayOfWeek[] = [];
//     if (daysStr) {
//       // Note: "ONLINE" does NOT appear in Days column - it appears in Building/Room columns
//       if (daysStr === "APPT") {
//         // Appointment-based scheduling
//         weekdays.push(DayOfWeek.APPT);
//         return weekdays;
//       } else if (daysStr === "FLEX") {
//         // FLEX scheduling
//         weekdays.push(DayOfWeek.FLEX);
//         return weekdays;
//       } else {
//         // Parse regular weekday patterns like MW, TR, MWF, etc.
//         let remaining = daysStr;
//         while (remaining.length > 0) {
//           if (remaining.startsWith("TH")) {
//             weekdays.push(DayOfWeek.THURSDAY);
//             remaining = remaining.slice(2);
//           } else if (remaining.startsWith("T")) {
//             weekdays.push(DayOfWeek.TUESDAY);
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("M")) {
//             weekdays.push(DayOfWeek.MONDAY);
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("W")) {
//             weekdays.push(DayOfWeek.WEDNESDAY);
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("R")) {
//             weekdays.push(DayOfWeek.THURSDAY); // R = Thursday in academic scheduling
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("F")) {
//             weekdays.push(DayOfWeek.FRIDAY);
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("S")) {
//             weekdays.push(DayOfWeek.SATURDAY); // TODO: Will there be class on Sat or Sunday?
//             remaining = remaining.slice(1);
//           } else if (remaining.startsWith("U")) {
//             weekdays.push(DayOfWeek.SUNDAY);
//             remaining = remaining.slice(1);
//           } else {
//             // Unknown character, skip it
//             remaining = remaining.slice(1);
//           }
//         }
//       }
//     }
//     return weekdays;
//   }

//   function parseTime(timeStr: string): { timeStart?: Date; timeEnd?: Date } {
//     let timeStart: Date | undefined;
//     let timeEnd: Date | undefined;

//     // Parse daily meeting times (e.g., "12:30-01:50PM")
//     // Returns Date objects with time-only (using epoch date 1970-01-01)
//     // Note: Does NOT parse semester start/end dates - those are handled separately
//     if (timeStr !== "TBA") {
//       const timeMatch = timeStr.match(/(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})(AM|PM)/);
//       if (timeMatch) {
//         const [, startHour, startMin, endHour, endMin, ampm] = timeMatch;

//         function convertTo24Hour(hour: number, period: string): number {
//           if (period === "PM" && hour !== 12) return hour + 12;
//           if (period === "AM" && hour === 12) return 0;
//           return hour;
//         }

//         // For times like "11:00-12:20PM", the start should be AM (11:00 AM - 12:20 PM)
//         let startPeriod = ampm;
//         let endPeriod = ampm;

//         if (ampm === "PM" && Number(startHour) === 11) {
//           startPeriod = "AM";
//         }
//         const startHour24 = convertTo24Hour(Number(startHour), startPeriod);
//         const endHour24 = convertTo24Hour(Number(endHour), endPeriod);

//         timeStart = new Date(0);
//         timeStart.setUTCHours(startHour24, Number(startMin), 0, 0);
//         timeEnd = new Date(0);
//         timeEnd.setUTCHours(endHour24, Number(endMin), 0, 0);
//       }
//     }

//     return { timeStart, timeEnd };
//   }

//   async function parseMeetingLine(remainder: string, hasClassNumber: boolean): Promise<ParsedSectionRow | null> {
//     // The remainder should contain: Component SCT Days Time Start_DT End_DT Bldg Room Instructor
//     // Example: "TUT T01 APPT TBA 25-AUG-2025 18-DEC-2025 TBA TBA Donovan Finn"

//     // Split by whitespace but be careful with instructor names that contain spaces
//     const tokens = remainder.trim().split(/\s+/);

//     console.log(`Parsing tokens:`, tokens);

//     if (tokens.length < 3) {
//       return null; // Not enough tokens to parse
//     }

//     const component = tokens[0]; // TUT, LEC, LAB, REC, SEM
//     const sectionCode = tokens[1]; // T01, T02, L01, etc.

//     // Extract section number from section code (T01 -> 1, L02 -> 2)
//     const sectionMatch = sectionCode.match(/[A-Z]+(\d+)/);
//     const sectionNumber = sectionMatch ? Number(sectionMatch[1]) : 1;

//     let tokenIndex = 2;

//     // Parse Days
//     const daysStr = tokens[tokenIndex] || "";
//     tokenIndex++;
//     console.log(`  Days string: "${daysStr}" at index ${tokenIndex - 1}`);

//     // Parse Time
//     const timeStr = tokens[tokenIndex] || "TBA";
//     tokenIndex++;
//     console.log(`  Time string: "${timeStr}" at index ${tokenIndex - 1}`);

//     // Skip Start_DT and End_DT (we're ignoring these for now)
//     if (tokenIndex < tokens.length && tokens[tokenIndex].match(/\d{2}-[A-Z]{3}-\d{4}/)) {
//       console.log(`  Skipping Start_DT: "${tokens[tokenIndex]}"`);
//       tokenIndex++; // Skip Start_DT
//     }
//     if (tokenIndex < tokens.length && tokens[tokenIndex].match(/\d{2}-[A-Z]{3}-\d{4}/)) {
//       console.log(`  Skipping End_DT: "${tokens[tokenIndex]}"`);
//       tokenIndex++; // Skip End_DT
//     }

//     // Parse Building
//     let building = "TBA";
//     if (tokenIndex < tokens.length && tokens[tokenIndex] !== "TBA") {
//       building = tokens[tokenIndex];
//     }
//     console.log(`  Building: "${building}" from token "${tokens[tokenIndex]}"`);
//     tokenIndex++;

//     // Parse Room
//     let room = "TBA";
//     if (tokenIndex < tokens.length && tokens[tokenIndex] !== "TBA") {
//       room = tokens[tokenIndex];
//     }
//     console.log(`  Room: "${room}" from token "${tokens[tokenIndex]}"`);
//     tokenIndex++;

//     // Parse Instructor (remaining tokens)
//     let instructorName = "";
//     if (tokenIndex < tokens.length) {
//       instructorName = tokens.slice(tokenIndex).join(" ");
//       if (instructorName === "TBA") {
//         instructorName = "";
//       }
//     }
//     console.log(`  Instructor: "${instructorName}"`);

//     const weekdays = parseDays(daysStr);
//     console.log(`  Parsed weekdays:`, weekdays, `from daysStr: "${daysStr}"`);
//     const { timeStart, timeEnd } = parseTime(timeStr);
//     const { capacity, waitlistCapacity } = await calculateCapacity(
//       building === "TBA" ? undefined : building,
//       room === "TBA" ? undefined : room,
//     );

//     // Determine instruction mode based on location (not Days column)
//     // ONLINE appears in Building/Room columns, not in Days column
//     const instructionMode: InstructionMode =
//       building === "ONLINE" || room === "ONLINE"
//         ? InstructionMode.REMOTE // Fully online courses have ONLINE as building or room
//         : daysStr === "APPT"
//           ? InstructionMode.HYBRID // Appointment-based, could be mix of in-person/online
//           : timeStr === "TBA" && (building === "TBA" || !building) && (room === "TBA" || !room)
//             ? InstructionMode.HYBRID // TBA time with no location might be flexible/hybrid
//             : InstructionMode.IN_PERSON; // Regular scheduled in-person courses

//     // Map component to CourseSectionType enum
//     const sectionType: CourseSectionType =
//       component === "LEC"
//         ? CourseSectionType.LEC
//         : component === "LAB"
//           ? CourseSectionType.LAB
//           : component === "REC"
//             ? CourseSectionType.REC
//             : component === "TUT"
//               ? CourseSectionType.TUT
//               : component === "SEM"
//                 ? CourseSectionType.SEM
//                 : CourseSectionType.LEC; // Default to LEC for unknown types

//     return {
//       id: hasClassNumber ? 0 : -(results.length + 1000), // Will be set by caller for real class numbers
//       course: currentCourse,
//       sectionNumber,
//       capacity,
//       waitlistCapacity,
//       weekdays,
//       timeStart,
//       timeEnd,
//       instructionMode,
//       instructorName: instructorName || undefined,
//       room: room === "TBA" ? undefined : room,
//       building: building === "TBA" ? undefined : building,
//       type: sectionType,
//     };
//   }

//   for (let i = 0; i < lines.length; i++) {
//     const line = lines[i];

//     // Skip page headers, footers, and decorative lines
//     if (
//       line.includes("Undergraduate Courses") ||
//       line.includes("DEPT  CRS  DC/SK") ||
//       line.includes("Cls Nbr Cmp SCT") ||
//       line.includes("___________") ||
//       line.includes("State University") ||
//       line.includes("Schedule of Classes") ||
//       line.includes("Statements herein") ||
//       line.match(/^[_-]+$/) ||
//       (line.includes("Courses") && line.includes(")"))
//     ) {
//       continue;
//     }

//     // Skip note/prerequisite lines AND their continuation lines
//     // We need to skip these but continue tracking the current course
//     if (line.match(/^(Note:|Prerequisite|Advisory|Corequisite|Anti-requisite|Offered as)/i)) {
//       console.log(`Skipping prerequisite/note line: "${line}"`);

//       // Also skip continuation lines (lines that don't start with a class number or course code)
//       // until we hit the next valid line
//       let j = i + 1;
//       while (
//         j < lines.length &&
//         !lines[j].match(/^\d{5}/) && // Not a class number
//         !lines[j].match(/^[A-Z]{2,4}\s*\d{2,3}/) && // Not a course code
//         !lines[j].match(/^\s*(LEC|LAB|REC|SEM|TUT)\s+[A-Z]\d+/) && // Not a component line
//         !lines[j].match(/^(.+?)\s*\(([A-Z]{2,4})\)\s*Courses$/) // Not a department header
//       ) {
//         console.log(`  Skipping continuation line: "${lines[j]}"`);
//         j++;
//       }
//       // Skip forward to the last continuation line
//       i = j - 1;
//       continue;
//     }

//     // Look for department header: "Computer Science (CSE) Courses"
//     const deptMatch = line.match(/^(.+?)\s*\(([A-Z]{2,4})\)\s*Courses$/);
//     if (deptMatch) {
//       currentDepartment = deptMatch[2];
//       console.log("Found department:", currentDepartment);
//       continue;
//     }

//     // Look for course header: "AAS 110GAppreciating Indian MusicCredit(s): 3SBC: ARTS"
//     const courseMatch = line.match(/^([A-Z]{2,4})\s*(\d{2,3})[A-Z]?(.+?)Credit\(s\):\s*(\d+)/);
//     if (courseMatch) {
//       const [, dept, number] = courseMatch;
//       currentCourse = `${dept}${number}`; // Use base course code, ignore optional letter
//       console.log("Found course:", currentCourse);
//       continue;
//     }

//     // Look for meeting/section lines starting with 5-digit class number
//     const meetingMatch = line.match(/^(\d{5})(.+)/);
//     if (meetingMatch && currentCourse) {
//       const classNumber = Number(meetingMatch[1]);
//       const remainder = meetingMatch[2];

//       console.log("Processing meeting line:", { classNumber, remainder, currentCourse });

//       const parsed = await parseMeetingLine(remainder, true);
//       if (parsed) {
//         parsed.id = classNumber;

//         console.log("Parsed section:", {
//           id: parsed.id,
//           course: parsed.course,
//           sectionNumber: parsed.sectionNumber,
//           weekdays: parsed.weekdays,
//           timeStart: parsed.timeStart?.toISOString(),
//           timeEnd: parsed.timeEnd?.toISOString(),
//           instructionMode: parsed.instructionMode,
//           instructorName: parsed.instructorName,
//         });

//         results.push(parsed);
//       } else {
//         console.log("Could not parse meeting line:", remainder);
//       }
//     }
//     // Also look for meeting lines that don't start with class number but have component
//     else if (currentCourse && line.match(/^\s*(LEC|LAB|REC|SEM|TUT)\s+[A-Z]\d+/)) {
//       console.log("Processing meeting line without class number:", { line, currentCourse });

//       const trimmedLine = line.trim();
//       const parsed = await parseMeetingLine(trimmedLine, false);

//       if (parsed) {
//         console.log("Parsed section without class number:", {
//           id: parsed.id,
//           course: parsed.course,
//           sectionNumber: parsed.sectionNumber,
//           weekdays: parsed.weekdays,
//           timeStart: parsed.timeStart?.toISOString(),
//           timeEnd: parsed.timeEnd?.toISOString(),
//           instructionMode: parsed.instructionMode,
//           instructorName: parsed.instructorName,
//         });

//         results.push(parsed);
//       } else {
//         console.log("Could not parse meeting line without class number:", trimmedLine);
//       }
//     }
//   }

//   console.log("Final parsing results:", {
//     totalResults: results.length,
//     sampleResults: results.slice(0, 3),
//   });

//   return results;
// }

// export async function importScheduleFromPdf(semesterId: number, pdfBuffer: Buffer, subjects?: string) {
//   console.log("PDF parsing started:", {
//     semesterId,
//     subjects,
//     bufferSize: pdfBuffer.length,
//   });

//   const { text } = await pdfParse(pdfBuffer);
//   console.log("PDF text extracted:", {
//     textLength: text.length,
//     firstLines: text.split("\n").slice(0, 10),
//     sampleMiddle: text.split("\n").slice(50, 60),
//   });

//   const rows = await parseScheduleText(text);
//   console.log("Parsed rows:", {
//     totalRows: rows.length,
//     sampleRows: rows.slice(0, 3),
//   });

//   // Filter by subjects if specified
//   let filteredRows = rows;
//   if (subjects && subjects.trim()) {
//     const subjectList = subjects
//       .split(",")
//       .map((s) => s.trim().toUpperCase())
//       .filter(Boolean);
//     filteredRows = rows.filter((row) => {
//       const dept = row.course.replace(/\d.*/, "").toUpperCase();
//       return subjectList.includes(dept);
//     });
//   }

//   // Group sections by course to handle associated sections
//   const sectionsByCourse = new Map<string, ParsedSectionRow[]>();
//   filteredRows.forEach((row) => {
//     const course = row.course;
//     if (!sectionsByCourse.has(course)) {
//       sectionsByCourse.set(course, []);
//     }
//     sectionsByCourse.get(course)!.push(row);
//   });

//   // Process associated sections: link LAB sections to LEC sections within the same course
//   sectionsByCourse.forEach((sections, course) => {
//     const lecSections = sections.filter((s) => s.type === CourseSectionType.LEC);
//     const labSections = sections.filter((s) => s.type === CourseSectionType.LAB);

//     // If we have both LEC and LAB sections for the same course, they might be associated
//     if (lecSections.length > 0 && labSections.length > 0) {
//       console.log(
//         `Course ${course}: Found ${lecSections.length} LEC and ${labSections.length} LAB sections - checking for associations`,
//       );

//       // Simple heuristic: if LAB sections have similar section numbers to LEC sections, associate them
//       lecSections.forEach((lec) => {
//         const associatedLabs = labSections.filter((lab) => {
//           // Associate if they have the same section number or are sequentially numbered
//           return (
//             lab.sectionNumber === lec.sectionNumber ||
//             Math.abs((lab.sectionNumber || 0) - (lec.sectionNumber || 0)) <= 1
//           );
//         });

//         if (associatedLabs.length > 0) {
//           if (!lec.associatedSections) {
//             lec.associatedSections = [];
//           }
//           lec.associatedSections.push(...associatedLabs.map((lab) => lab.id));
//           console.log(`  -> LEC ${lec.id} associated with LABs: ${associatedLabs.map((lab) => lab.id).join(", ")}`);
//         }
//       });
//     }
//   });

//   // Process in batches to handle large datasets efficiently
//   const BATCH_SIZE = 100; // Process 100 sections at a time
//   let upserted = 0;
//   let updated = 0;
//   const errors: string[] = [];
//   const warnings: string[] = [];

//   console.log(`Processing ${filteredRows.length} sections in batches of ${BATCH_SIZE}`);

//   for (let batchStart = 0; batchStart < filteredRows.length; batchStart += BATCH_SIZE) {
//     const batchEnd = Math.min(batchStart + BATCH_SIZE, filteredRows.length);
//     const batch = filteredRows.slice(batchStart, batchEnd);

//     console.log(
//       `Processing batch ${Math.floor(batchStart / BATCH_SIZE) + 1}/${Math.ceil(filteredRows.length / BATCH_SIZE)} (rows ${batchStart + 1}-${batchEnd})`,
//     );

//     const batchResults = await processBatch(batch, semesterId, errors, warnings);
//     upserted += batchResults.upserted;
//     updated += batchResults.updated;

//     // Optional: Add a small delay between batches to prevent overwhelming the database
//     if (batchEnd < filteredRows.length) {
//       await new Promise((resolve) => setTimeout(resolve, 10)); // 10ms delay
//     }
//   }

//   const message = `Imported ${filteredRows.length} rows; upserted ${upserted}, updated ${updated}${
//     errors.length ? " with errors" : ""
//   }${warnings.length ? " with warnings" : ""}`;
//   const responseData = {
//     total: filteredRows.length,
//     upserted,
//     updated,
//     errors,
//     warnings,
//     ...(subjects && { subjectsFilter: subjects, originalTotal: rows.length }),
//   };
//   return ServiceResponse.success(message, responseData, StatusCodes.OK);
// }

// async function processBatch(
//   batch: ParsedSectionRow[],
//   semesterId: number,
//   errors: string[],
//   warnings: string[],
// ): Promise<{ upserted: number; updated: number }> {
//   let batchUpserted = 0;
//   let batchUpdated = 0;

//   for (const row of batch) {
//     try {
//       // Ensure a bare Course exists; if not, create a placeholder minimal record
//       const dept = row.course.replace(/\d.*/, "");
//       const numStr = row.course.replace(/^[A-Z]+/, "");
//       const number = parseInt(numStr, 10);

//       // Validate that we got a valid number
//       if (isNaN(number) || number <= 0) {
//         throw new Error(`Invalid course number extracted from "${row.course}": "${numStr}" -> ${number}`);
//       }

//       // Course ID matches the normalized course code (without optional letter)
//       const courseId = `${dept}${number}`;

//       const existingCourse = await Course.findById(courseId).exec();
//       if (!existingCourse) {
//         await Course.create({
//           _id: courseId,
//           department: dept,
//           number,
//           credits: 0,
//           requisite: {},
//           sbcs: [],
//           name: courseId,
//           description: "Imported from schedule",
//         });
//       }

//       // Try to find instructor by name if provided
//       let instructorIds: string[] = [];
//       if (row.instructorName && row.instructorName.trim()) {
//         const instructorName = row.instructorName.trim();

//         // Find instructors with matching name (case-insensitive)
//         const matchingInstructors = await User.find({
//           name: { $regex: new RegExp(`^${instructorName}$`, "i") },
//           role: "instructor",
//         }).exec();

//         if (matchingInstructors.length === 0) {
//           warnings.push(`Class ${row.id}: Instructor "${instructorName}" not found in user database`);
//         } else if (matchingInstructors.length > 1) {
//           warnings.push(`Class ${row.id}: Multiple instructors named "${instructorName}" found, using first match`);
//           instructorIds = [matchingInstructors[0]._id.toString()];
//         } else {
//           instructorIds = [matchingInstructors[0]._id.toString()];
//         }
//       }

//       const update: Record<string, unknown> = {
//         semester: semesterId,
//         course: courseId, // Reference the normalized course code (without optional letter)
//         sectionNumber: row.sectionNumber ?? 1,
//         capacity: row.capacity ?? 0,
//         type: row.type ?? CourseSectionType.LEC, // Default to LEC
//         instructionMode: row.instructionMode ?? InstructionMode.IN_PERSON, // Default to IN_PERSON?
//         courseStatus: CourseStatus.OPEN, // Default to OPEN; can be updated later
//         // gradeEntries: [], // Not importing grades from schedule
//         waitlistCapacity: row.waitlistCapacity ?? 0, // Use calculated waitlist capacity
//       };

//       // Add associated sections if present
//       if (row.associatedSections && row.associatedSections.length > 0) {
//         update.associatedSections = row.associatedSections;
//       }

//       // Add instructor if found
//       if (instructorIds.length > 0) {
//         update.instructors = instructorIds;
//       }

//       if (row.timeStart || row.timeEnd || (row.weekdays && row.weekdays.length > 0)) {
//         // Find location document if room/building info exists
//         let locationId: string | undefined;
//         if (row.room && row.building) {
//           locationId = await findLocation(row.building, row.room);
//         }

//         const meetingTime: {
//           timeStart?: Date;
//           timeEnd?: Date;
//           weekdays?: DayOfWeek[];
//           location?: string;
//         } = {
//           timeStart: row.timeStart,
//           timeEnd: row.timeEnd,
//           weekdays: row.weekdays,
//         };

//         // Add location reference if we have one
//         if (locationId) {
//           meetingTime.location = locationId;
//         }

//         update.meetingTimes = [meetingTime];
//       }

//       const result = await CourseSection.updateOne(
//         { semester: semesterId, classNbr: row.id },
//         { $set: { classNbr: row.id, ...update } },
//         { upsert: true },
//       ).exec();

//       if (result.upsertedCount && result.upsertedCount > 0) batchUpserted += 1;
//       else if (result.modifiedCount && result.modifiedCount > 0) batchUpdated += 1;
//     } catch (e) {
//       const msg = e instanceof Error ? e.message : String(e);
//       errors.push(`Class ${row.id}: ${msg}`);
//     }
//   }

//   return { upserted: batchUpserted, updated: batchUpdated };
// }
