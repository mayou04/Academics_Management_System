// Import the internal implementation to avoid pdf-parse's debug mode in index.js
// which tries to read a non-existent test PDF when module.parent is undefined under ESM/tsx.
import pdfParse from "pdf-parse/lib/pdf-parse.js";
import { StatusCodes } from "http-status-codes";
import { ServiceResponse } from "@/utils/serviceResponse";
import { Course, CourseSection, Location } from "@/db/course.schema";
import { User } from "@/db/user.schema";

// Minimal parser for SBU UGRD schedule PDFs (best-effort; accepts unknown instructors)
// Expected to extract: classNumber, course code (e.g., CSE 214), sectionNumber, type, capacity, instructor name
// Instructor matching: Attempts to link instructor names from PDFs to User records by name (case-insensitive)
// - If no instructor found: warning issued, section created without instructor
// - If multiple instructors with same name: warning issued, first match used
// - If exact match found: instructor linked to section
// We will rely on regex patterns commonly found in such PDFs. This is a heuristic, not exact.
//
// [ ] Future enhancements might be needed:
// 1. Parse and store individual course start/end dates from PDF (e.g., "25-AUG-2025" to "18-DEC-2025")
//    Currently assumes all courses follow semester schedule
// 2. Handle courses with irregular schedules or breaks within semester
// 3. Support courses with different start/end dates than standard semester
//
//
// CURRENT ASSUMPTIONS:
// - All courses in a semester have same start/end dates
// - No irregular schedules or mid-semester breaks
// - timeStart/timeEnd store only daily meeting times (e.g., 12:30 PM - 1:50 PM)

// Room capacity interface matching rooms1.yaml format
interface RoomCapacityData {
  rooms: Array<{
    building: string;
    room: string;
    capacity: number;
  }>;
}

// Cache for room capacity data to avoid re-querying database
let roomCapacityCache: RoomCapacityData | null = null;

async function loadRoomCapacities(): Promise<RoomCapacityData> {
  if (roomCapacityCache) {
    return roomCapacityCache;
  }

  // Read room capacities from database (populated by Room Capacities Import feature)
  try {
    const locations = await Location.find({}, { building: 1, room: 1, capacity: 1 }).exec();
    roomCapacityCache = {
      rooms: locations.map((loc) => ({
        building: loc.building,
        room: loc.room,
        capacity: loc.capacity,
      })),
    };
    console.log(`Loaded ${roomCapacityCache.rooms.length} room capacities from database`);
    return roomCapacityCache;
  } catch (error) {
    console.warn("Could not load room capacities from database, using default capacity of 20:", error);
    return { rooms: [] };
  }
}

async function calculateCapacity(
  building?: string,
  room?: string,
): Promise<{ capacity: number; waitlistCapacity: number }> {
  const DEFAULT_CAPACITY = 20;

  if (!building || !room) {
    const capacity = DEFAULT_CAPACITY;
    return {
      capacity,
      waitlistCapacity: Math.floor(capacity * 0.2), // 20% of class capacity
    };
  }

  const roomData = await loadRoomCapacities();
  const foundRoom = roomData.rooms.find((r) => r.building.toLowerCase() === building.toLowerCase() && r.room === room);

  const capacity = foundRoom ? foundRoom.capacity : DEFAULT_CAPACITY;
  return {
    capacity,
    waitlistCapacity: Math.floor(capacity * 0.2), // 20% of class capacity
  };
}

// Create or find a Location document based on building, room, and capacity
async function findOrCreateLocation(building: string, room: string, capacity: number): Promise<string | undefined> {
  if (!building || !room) {
    return undefined;
  }

  try {
    // Try to find existing location
    let location = await Location.findOne({ building, room });

    if (!location) {
      // Create new location document
      location = new Location({
        building,
        room,
        capacity,
      });
      await location.save();
      console.log(`Created new location: ${building} ${room} (capacity: ${capacity})`);
    } else if (location.capacity !== capacity) {
      // Update capacity if different (room capacity might have changed)
      location.capacity = capacity;
      await location.save();
      console.log(`Updated location capacity: ${building} ${room} -> ${capacity}`);
    }

    return location._id.toString();
  } catch (error) {
    console.warn(`Failed to create/find location ${building} ${room}:`, error);
    return undefined;
  }
}

interface ParsedSectionRow {
  id: number; // 5-digit class number
  course: string; // e.g., CSE214
  sectionNumber?: number;
  capacity?: number;
  waitlistCapacity?: number;
  weekdays?: string[];
  timeStart?: Date;
  timeEnd?: Date;
  instructionMode?: string;
  instructorName?: string;
  room?: string;
  building?: string;
}

async function parseScheduleText(text: string): Promise<ParsedSectionRow[]> {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const results: ParsedSectionRow[] = [];

  console.log("Parsing lines:", {
    totalLines: lines.length,
    sampleLines: lines.slice(0, 20),
  });

  // State machine to track current course context
  let currentCourse = "";
  let currentDepartment = "";

  // Helper functions to eliminate duplication
  function parseDays(daysStr: string): string[] {
    const weekdays: string[] = [];
    if (daysStr && !["ONLINE", "APPT"].includes(daysStr)) {
      let remaining = daysStr;
      while (remaining.length > 0) {
        if (remaining.startsWith("TH")) {
          weekdays.push("TH");
          remaining = remaining.slice(2);
        } else if (remaining.startsWith("T")) {
          weekdays.push("T");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("M")) {
          weekdays.push("M");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("W")) {
          weekdays.push("W");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("R")) {
          weekdays.push("R");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("F")) {
          weekdays.push("F");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("S")) {
          weekdays.push("S");
          remaining = remaining.slice(1);
        } else if (remaining.startsWith("U")) {
          weekdays.push("U");
          remaining = remaining.slice(1);
        } else {
          remaining = remaining.slice(1);
        }
      }
    }
    return weekdays;
  }

  function parseTime(timeStr: string): { timeStart?: Date; timeEnd?: Date } {
    let timeStart: Date | undefined;
    let timeEnd: Date | undefined;

    // Parse daily meeting times (e.g., "12:30-01:50PM")
    // Returns Date objects with time-only (using epoch date 1970-01-01)
    // Note: Does NOT parse semester start/end dates - those are handled separately
    if (timeStr !== "TBA") {
      const timeMatch = timeStr.match(/(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})(AM|PM)/);
      if (timeMatch) {
        const [, startHour, startMin, endHour, endMin, ampm] = timeMatch;

        function convertTo24Hour(hour: number, period: string): number {
          if (period === "PM" && hour !== 12) return hour + 12;
          if (period === "AM" && hour === 12) return 0;
          return hour;
        }

        // For times like "11:00-12:20PM", the start should be AM (11:00 AM - 12:20 PM)
        let startPeriod = ampm;
        let endPeriod = ampm;

        if (ampm === "PM" && Number(startHour) === 11) {
          startPeriod = "AM";
        }
        const startHour24 = convertTo24Hour(Number(startHour), startPeriod);
        const endHour24 = convertTo24Hour(Number(endHour), endPeriod);

        timeStart = new Date(0);
        timeStart.setUTCHours(startHour24, Number(startMin), 0, 0);
        timeEnd = new Date(0);
        timeEnd.setUTCHours(endHour24, Number(endMin), 0, 0);
      }
    }

    return { timeStart, timeEnd };
  }

  function extractRoomAndInstructor(locationAndInstructor: string): {
    room?: string;
    building?: string;
    instructorName?: string;
  } {
    // [ ] Parse and store actual course start/end dates from PDF (e.g., "25-AUG-2025" to "18-DEC-2025")
    // Currently ignoring semester date range - timeStart/timeEnd only store daily meeting times
    // Future enhancement: Extract semester dates for courses with different duration
    // Remove date patterns first: "25-AUG-202518-DEC-2025FREY HALL205Aruna Sharma"
    const withoutDates = locationAndInstructor.replace(/\d{2}-[A-Z]{3}-\d{4}/g, "").trim();

    // Now parse: "FREY HALL205Aruna Sharma" -> building: "FREY HALL", room: "205", instructor: "Aruna Sharma"
    // Look for pattern: Building + room number (3-4 digits) + instructor name
    const match = withoutDates.match(/^(.+?)(\d{3,4})([A-Z].*)$/);

    if (match) {
      const building = match[1].trim();
      const room = match[2];
      const instructorName = match[3].trim();
      return { room, building, instructorName };
    } // Fallback: if pattern doesn't match, try to split by spaces
    const tokens = withoutDates.split(/\s+/);
    if (tokens.length >= 3) {
      // Assume last token(s) is instructor, before that is room/building
      return { instructorName: tokens.slice(-2).join(" ") };
    }

    return { instructorName: withoutDates };
  }

  async function parseMeetingLine(remainder: string, hasClassNumber: boolean): Promise<ParsedSectionRow | null> {
    let component = "";
    let actualRemainder = remainder;
    let extractedDays = "";

    // Check for glued component+day patterns first (RECT, RECR)
    if (remainder.startsWith("RECT")) {
      component = "REC";
      extractedDays = "T";
      actualRemainder = remainder.slice(4);
    } else if (remainder.startsWith("RECR")) {
      component = "REC";
      extractedDays = "R";
      actualRemainder = remainder.slice(4);
    } else {
      // Standard pattern matching
      const meetingPattern =
        /^(LEC|LAB|REC|SEM|TUT)(\d{2})([MTWRFSU]+|ONLINE|APPT)(\d{1,2}:\d{2}-\d{1,2}:\d{2}[AP]M|TBA)(.+)$/;
      const match = meetingPattern.exec(remainder);

      if (match) {
        [, component, , extractedDays] = match;
        actualRemainder = remainder;
      }
    }

    // Parse the remainder with the corrected component
    const finalPattern =
      extractedDays && (extractedDays === "T" || extractedDays === "R")
        ? new RegExp(`^${component}(\\d{2})(\\d{1,2}:\\d{2}-\\d{1,2}:\\d{2}[AP]M|TBA)(.+)$`)
        : /^(LEC|LAB|REC|SEM|TUT)(\d{2})([MTWRFSU]+|ONLINE|APPT)(\d{1,2}:\d{2}-\d{1,2}:\d{2}[AP]M|TBA)(.+)$/;

    const finalMatch = finalPattern.exec(actualRemainder);

    if (finalMatch) {
      let sectionStr, daysStr, timeStr, locationAndInstructor;

      if (extractedDays && (extractedDays === "T" || extractedDays === "R")) {
        // For RECT/RECR cases
        [, sectionStr, timeStr, locationAndInstructor] = finalMatch;
        daysStr = extractedDays;
      } else {
        // For standard cases
        [, , sectionStr, daysStr, timeStr, locationAndInstructor] = finalMatch;
      }

      const sectionNumber = Number(sectionStr);
      const weekdays = parseDays(daysStr);
      const { timeStart, timeEnd } = parseTime(timeStr);
      const { room, building, instructorName } = extractRoomAndInstructor(locationAndInstructor);
      const { capacity, waitlistCapacity } = await calculateCapacity(building, room);

      const instructionMode =
        daysStr === "ONLINE" ? "online" : daysStr === "APPT" ? "appointment" : timeStr === "TBA" ? "tba" : "in person";

      return {
        id: hasClassNumber ? 0 : -(results.length + 1000), // Will be set by caller for real class numbers
        course: currentCourse,
        sectionNumber,
        capacity,
        waitlistCapacity,
        weekdays,
        timeStart,
        timeEnd,
        instructionMode,
        instructorName,
        room,
        building,
      };
    }

    return null;
  }

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip page headers, footers, and decorative lines
    if (
      line.includes("Undergraduate Courses") ||
      line.includes("DEPT  CRS  DC/SK") ||
      line.includes("Cls Nbr Cmp SCT") ||
      line.includes("___________") ||
      line.includes("State University") ||
      line.includes("Schedule of Classes") ||
      line.includes("Statements herein") ||
      line.match(/^[_-]+$/) ||
      (line.includes("Courses") && line.includes(")"))
    ) {
      continue;
    }

    // Skip note/prerequisite lines
    if (line.match(/^(Note:|Prerequisite|Advisory|Corequisite|Anti-requisite|Offered as)/i)) {
      continue;
    }

    // Look for department header: "Computer Science (CSE) Courses"
    const deptMatch = line.match(/^(.+?)\s*\(([A-Z]{2,4})\)\s*Courses$/);
    if (deptMatch) {
      currentDepartment = deptMatch[2];
      console.log("Found department:", currentDepartment);
      continue;
    }

    // Look for course header: "AAS 110GAppreciating Indian MusicCredit(s): 3SBC: ARTS"
    const courseMatch = line.match(/^([A-Z]{2,4})\s*(\d{2,3})[A-Z]?(.+?)Credit\(s\):\s*(\d+)/);
    if (courseMatch) {
      const [, dept, number] = courseMatch;
      currentCourse = `${dept}${number}`; // Use base course code, ignore optional letter
      console.log("Found course:", currentCourse);
      continue;
    }

    // Look for meeting/section lines starting with 5-digit class number
    const meetingMatch = line.match(/^(\d{5})(.+)/);
    if (meetingMatch && currentCourse) {
      const classNumber = Number(meetingMatch[1]);
      const remainder = meetingMatch[2];

      console.log("Processing meeting line:", { classNumber, remainder, currentCourse });

      const parsed = await parseMeetingLine(remainder, true);
      if (parsed) {
        parsed.id = classNumber;

        console.log("Parsed section:", {
          id: parsed.id,
          course: parsed.course,
          sectionNumber: parsed.sectionNumber,
          weekdays: parsed.weekdays,
          timeStart: parsed.timeStart?.toISOString(),
          timeEnd: parsed.timeEnd?.toISOString(),
          instructionMode: parsed.instructionMode,
          instructorName: parsed.instructorName,
        });

        results.push(parsed);
      } else {
        console.log("Could not parse meeting line:", remainder);
      }
    }
    // Also look for meeting lines that don't start with class number but have component
    else if (currentCourse && line.match(/^\s*(LEC|LAB|REC|SEM|TUT|RECT|RECR)/)) {
      console.log("Processing meeting line without class number:", { line, currentCourse });

      const trimmedLine = line.trim();
      const parsed = await parseMeetingLine(trimmedLine, false);

      if (parsed) {
        console.log("Parsed section without class number:", {
          id: parsed.id,
          course: parsed.course,
          sectionNumber: parsed.sectionNumber,
          weekdays: parsed.weekdays,
          timeStart: parsed.timeStart?.toISOString(),
          timeEnd: parsed.timeEnd?.toISOString(),
          instructionMode: parsed.instructionMode,
          instructorName: parsed.instructorName,
        });

        results.push(parsed);
      } else {
        console.log("Could not parse meeting line without class number:", trimmedLine);
      }
    }
  }

  console.log("Final parsing results:", {
    totalResults: results.length,
    sampleResults: results.slice(0, 3),
  });

  return results;
}

export async function importScheduleFromPdf(semesterId: number, pdfBuffer: Buffer, subjects?: string) {
  console.log("PDF parsing started:", {
    semesterId,
    subjects,
    bufferSize: pdfBuffer.length,
  });

  // [ ] REMOVE THIS IN PRODUCTION - It clear all course section data before import (testing only)
  await CourseSection.deleteMany({});
  console.log("All CourseSection documents deleted before import (testing mode)");

  const { text } = await pdfParse(pdfBuffer);
  console.log("PDF text extracted:", {
    textLength: text.length,
    firstLines: text.split("\n").slice(0, 10),
    sampleMiddle: text.split("\n").slice(50, 60),
  });

  const rows = await parseScheduleText(text);
  console.log("Parsed rows:", {
    totalRows: rows.length,
    sampleRows: rows.slice(0, 3),
  });

  // Filter by subjects if specified
  let filteredRows = rows;
  if (subjects && subjects.trim()) {
    const subjectList = subjects
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    filteredRows = rows.filter((row) => {
      const dept = row.course.replace(/\d.*/, "").toUpperCase();
      return subjectList.includes(dept);
    });
  }

  let upserted = 0;
  let updated = 0;
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const row of filteredRows) {
    try {
      // Ensure a bare Course exists; if not, create a placeholder minimal record
      const dept = row.course.replace(/\d.*/, "");
      const numStr = row.course.replace(/^[A-Z]+/, "");
      const number = parseInt(numStr, 10);

      // Validate that we got a valid number
      if (isNaN(number) || number <= 0) {
        throw new Error(`Invalid course number extracted from "${row.course}": "${numStr}" -> ${number}`);
      }

      // Course ID matches the normalized course code (without optional letter)
      const courseId = `${dept}${number}`;

      const existingCourse = await Course.findById(courseId).exec();
      if (!existingCourse) {
        await Course.create({
          _id: courseId,
          department: dept,
          number,
          credits: 0,
          requisite: {},
          sbcs: [],
          name: courseId,
          description: "Imported from schedule",
        });
      }

      // Try to find instructor by name if provided
      let instructorIds: string[] = [];
      if (row.instructorName && row.instructorName.trim()) {
        const instructorName = row.instructorName.trim();

        // Find instructors with matching name (case-insensitive)
        const matchingInstructors = await User.find({
          name: { $regex: new RegExp(`^${instructorName}$`, "i") },
          role: "instructor",
        }).exec();

        if (matchingInstructors.length === 0) {
          warnings.push(`Class ${row.id}: Instructor "${instructorName}" not found in user database`);
        } else if (matchingInstructors.length > 1) {
          warnings.push(`Class ${row.id}: Multiple instructors named "${instructorName}" found, using first match`);
          instructorIds = [matchingInstructors[0]._id.toString()];
        } else {
          instructorIds = [matchingInstructors[0]._id.toString()];
        }
      }

      const update: Record<string, unknown> = {
        semester: semesterId,
        course: courseId, // Reference the normalized course code (without optional letter)
        sectionNumber: row.sectionNumber ?? 1,
        capacity: row.capacity ?? 0,
        type: "LEC", // Default to lecture
        instructionMode: row.instructionMode ?? "in person",
        courseStatus: "open", // Default to open
        waitlistCapacity: row.waitlistCapacity ?? 0, // Use calculated waitlist capacity
      };

      // Add instructor if found
      if (instructorIds.length > 0) {
        update.instructors = instructorIds;
      }

      if (row.timeStart || row.timeEnd || (row.weekdays && row.weekdays.length > 0)) {
        // Create or find location document if room/building info exists
        let locationId: string | undefined;
        if (row.room && row.building) {
          locationId = await findOrCreateLocation(row.building, row.room, row.capacity ?? 20);
        }

        const meetingTime: {
          timeStart?: Date;
          timeEnd?: Date;
          weekdays?: string[];
          location?: string;
        } = {
          timeStart: row.timeStart,
          timeEnd: row.timeEnd,
          weekdays: row.weekdays,
        };

        // Add location reference if we have one
        if (locationId) {
          meetingTime.location = locationId;
        }

        update.meetingTimes = [meetingTime];
      }

      const result = await CourseSection.updateOne(
        { _id: row.id },
        { $setOnInsert: { _id: row.id }, $set: update },
        { upsert: true },
      ).exec();

      if (result.upsertedCount && result.upsertedCount > 0) upserted += 1;
      else if (result.modifiedCount && result.modifiedCount > 0) updated += 1;
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      errors.push(`Class ${row.id}: ${msg}`);
    }
  }

  const message = `Imported ${filteredRows.length} rows; upserted ${upserted}, updated ${updated}${
    errors.length ? " with errors" : ""
  }${warnings.length ? " with warnings" : ""}`;
  const responseData = {
    total: filteredRows.length,
    upserted,
    updated,
    errors,
    warnings,
    ...(subjects && { subjectsFilter: subjects, originalTotal: rows.length }),
  };
  return ServiceResponse.success(message, responseData, StatusCodes.OK);
}

// [x] what's the gradeEntries filed?
// [x] why meetingTimes is a list?
// [ ] Implement logic to add and assign associatedSections (reference by 5-digit id)
// [ ] Currently creating a course document if the course does not exist when importing data.
//    If the course already exists, the import process should reference the existing course via its _id
