/**
 * Maps ParsedSection DTOs to CourseSection Mongoose documents
 * Handles enum mapping, capacity calculation, and location lookup
 */

import { CourseModel, LocationModel } from "@/db/course.schema";
import { UserModel, InstructorModel } from "@/db/user.schema";
import { debugLog, debugWarn } from "@/utils/scheduleImportDebug";
import type { ParsedSection } from "@/scraper/parser-pdfjs";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus, UserRole } from "@app-types/enums";

// Cache for room capacity data
let roomCapacityCache: Map<string, { building: string; room: string; capacity: number }> | null = null;

async function loadRoomCapacities(): Promise<Map<string, { building: string; room: string; capacity: number }>> {
  if (roomCapacityCache) {
    return roomCapacityCache;
  }

  try {
    const locations = await LocationModel.find({}, { building: 1, room: 1, capacity: 1 }).exec();
    roomCapacityCache = new Map();

    for (const loc of locations) {
      const key = `${loc.building}:${loc.room}`;
      roomCapacityCache.set(key, {
        building: loc.building,
        room: loc.room,
        capacity: loc.capacity,
      });
    }

    debugLog(`Loaded ${roomCapacityCache.size} room capacities from database`);
    return roomCapacityCache;
  } catch (error) {
    debugWarn("Could not load room capacities from database:", error);
    return new Map();
  }
}

/**
 * Find or create location by building and room
 * Creates temporary location if not found in database with -1 capacity to indicate it's from import
 */
async function findOrCreateLocationId(building?: string, room?: string): Promise<string | undefined> {
  if (!building || !room) {
    return undefined;
  }

  // Skip for special cases
  if (building === "ONLINE" || building === "TBA" || room === "ONLINE" || room === "TBA") {
    return undefined;
  }

  try {
    let location = await LocationModel.findOne({ building, room });

    if (!location) {
      // Create temporary location with -1 capacity to indicate it's from import
      debugLog(`Creating temporary location: ${building} ${room}`);
      location = await LocationModel.create({
        building,
        room,
        capacity: -1, // Negative capacity indicates temp location from import
      });
      debugLog(`  Created location ID: ${location._id}`);
    }

    return location._id.toString();
  } catch (error) {
    debugWarn(`Failed to find or create location ${building} ${room}:`, error);
    return undefined;
  }
}

async function calculateCapacity(
  building?: string,
  room?: string,
): Promise<{ capacity: number; waitlistCapacity: number }> {
  const DEFAULT_CAPACITY = 20;

  if (!building || !room) {
    return {
      capacity: DEFAULT_CAPACITY,
      waitlistCapacity: Math.ceil(DEFAULT_CAPACITY * 0.2),
    };
  }

  const roomData = await loadRoomCapacities();
  const key = `${building}:${room}`;
  const foundRoom = roomData.get(key);

  const capacity = foundRoom ? foundRoom.capacity : DEFAULT_CAPACITY;
  return {
    capacity,
    waitlistCapacity: Math.ceil(capacity * 0.2), // 20% rounded up
  };
}

/**
 * Map day letter to DayOfWeek enum
 * Supports: M (Monday), T (Tuesday), W (Wednesday), R (Thursday), F (Friday), S (Saturday), U (Sunday)
 */
function mapDayToEnum(day: "M" | "T" | "W" | "R" | "F" | "S" | "U"): DayOfWeek {
  switch (day) {
    case "M":
      return DayOfWeek.MONDAY;
    case "T":
      return DayOfWeek.TUESDAY;
    case "W":
      return DayOfWeek.WEDNESDAY;
    case "R":
      return DayOfWeek.THURSDAY;
    case "F":
      return DayOfWeek.FRIDAY;
    case "S":
      return DayOfWeek.SATURDAY;
    case "U":
      return DayOfWeek.SUNDAY;
  }
}

/**
 * Determine instruction mode based on meeting data
 */
function determineInstructionMode(meeting: ParsedSection["meetings"][0]): InstructionMode {
  if (meeting.building === "ONLINE" || meeting.room === "ONLINE") {
    return InstructionMode.REMOTE;
  }

  if (meeting.days.length === 0 && !meeting.timeStart) {
    // Days: APPT or FLEX (empty days array - Days column never contains "ONLINE")
    // Time: TBA or missing (undefined timeStart)
    return InstructionMode.HYBRID;
  }

  if (!meeting.timeStart && !meeting.building && !meeting.room) {
    // All TBA: time is TBA, building is TBA (undefined), room is TBA (undefined)
    return InstructionMode.HYBRID;
  }

  return InstructionMode.IN_PERSON;
}

/**
 * Map component string to CourseSectionType enum
 */
function mapComponentToType(component: string): CourseSectionType {
  switch (component.toUpperCase()) {
    case "LEC":
      return CourseSectionType.LEC;
    case "REC":
      return CourseSectionType.REC;
    case "LAB":
      return CourseSectionType.LAB;
    case "SEM":
      return CourseSectionType.SEM;
    case "TUT":
      return CourseSectionType.TUT;
    default:
      debugWarn(`Unknown component type: ${component}, defaulting to LEC`);
      return CourseSectionType.LEC;
  }
}

/**
 * Parse time string to Date object (time-only, using epoch date)
 */
function parseTimeToDate(timeStr?: string): Date | undefined {
  if (!timeStr) return undefined;

  const match = timeStr.match(/(\d{1,2}):(\d{2})(AM|PM)/);
  if (!match) return undefined;

  const [, hourStr, minStr, period] = match;
  let hour = Number(hourStr);

  if (period === "PM" && hour !== 12) {
    hour += 12;
  } else if (period === "AM" && hour === 12) {
    hour = 0;
  }

  const date = new Date(0);
  date.setUTCHours(hour, Number(minStr), 0, 0);
  return date;
}

/**
 * Find or create instructor by name (case-insensitive)
 * Creates temporary instructor User objects for instructors not in database
 */
async function findInstructorIds(instructorNames: string[]): Promise<{
  ids: string[];
  warnings: string[];
}> {
  const ids: string[] = [];
  const warnings: string[] = [];

  for (const name of instructorNames) {
    if (!name || name === "TBA") continue;

    const trimmedName = name.trim();
    const instructors = await UserModel.find({
      name: { $regex: new RegExp(`^${trimmedName}$`, "i") },
      role: UserRole.Instructor,
    }).exec();

    if (instructors.length === 0) {
      // Create temporary instructor user
      debugLog(`Creating temporary instructor: ${trimmedName}`);

      // Generate a temporary SBU_ID (using negative numbers to avoid conflicts with real IDs)
      const tempSbuId = -Math.abs(Math.floor(Math.random() * 1000000000));

      // Generate a temporary email from name with IMPORTED prefix to indicate it's from schedule import
      const emailSafeName = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, ".");
      const tempEmail = `IMPORTED.${emailSafeName}@stonybrook.edu`;

      try {
        const newInstructor = await InstructorModel.create({
          SBU_ID: tempSbuId,
          name: trimmedName,
          email: tempEmail,
          role: UserRole.Instructor, //  set role for discriminator // Placeholder for imported instructors
          schedules: new Map(), // Empty schedules map for new instructor
          permissionRequests: [], // Empty permission requests array
          incompleteDeadlineRequests: [], // Empty incomplete deadline requests array
        });

        ids.push(newInstructor._id.toString());
        warnings.push(`Created temporary instructor: ${trimmedName} (SBU_ID: ${tempSbuId})`);
      } catch (error) {
        // Log detailed error for debugging
        const errorMsg = error instanceof Error ? error.message : String(error);
        debugWarn(`Failed to create temporary instructor "${trimmedName}":`, errorMsg);

        // If instructor already exists (duplicate email/SBU_ID), try to find and use it
        if (errorMsg.includes("duplicate") || errorMsg.includes("E11000")) {
          const existing = await UserModel.findOne({
            name: { $regex: new RegExp(`^${trimmedName}$`, "i") },
            role: UserRole.Instructor,
          }).exec();

          if (existing) {
            ids.push(existing._id.toString());
            debugLog(`  Found existing instructor after duplicate error: ${trimmedName}`);
          } else {
            warnings.push(`Failed to create temporary instructor "${trimmedName}": ${errorMsg}`);
          }
        } else {
          warnings.push(`Failed to create temporary instructor "${trimmedName}": ${errorMsg}`);
        }
      }
    } else if (instructors.length > 1) {
      warnings.push(`Multiple instructors named "${trimmedName}" found, using first match`);
      ids.push(instructors[0]._id.toString());
    } else {
      ids.push(instructors[0]._id.toString());
    }
  }

  return { ids, warnings };
}

/**
 * Map a ParsedSection to CourseSection document data
 */
export async function mapParsedSectionToDocument(
  parsed: ParsedSection,
  semesterId: number,
  semesterTerm: string, // e.g., "Fall 2025" - passed from import orchestrator (one PDF = one semester)
): Promise<{
  data: Record<string, unknown>;
  warnings: string[];
  capacity: number;
}> {
  const warnings: string[] = [];

  debugLog(`\n=== Mapping Section ${parsed.classNbr} ===`);
  debugLog(`Course: ${parsed.subject} ${parsed.courseNumber} - ${parsed.title}`);
  debugLog(`Component: ${parsed.component}, Section: ${parsed.sectionCode}`);
  debugLog(`Meetings: ${parsed.meetings.length}`);

  if (!parsed.classNbr) {
    throw new Error("Cannot map section without class number");
  }

  const classNbr = Number(parsed.classNbr);
  const courseCode = `${parsed.subject}${parsed.courseNumber}`;

  // Search for existing course by courseCode & term (case-insensitive)
  const existingCourse = await CourseModel.findOne({
    courseCode,
    term: { $regex: new RegExp(`^${semesterTerm}$`, "i") },
  }).exec();

  if (!existingCourse) {
    // Create minimal placeholder course
    await CourseModel.create({
      courseCode,
      department: parsed.subject,
      term: semesterTerm, // e.g., "Fall 2025"
      number: Number(parsed.courseNumber),
      credits: 0,
      requisite: {},
      sbcs: [],
      name: `${courseCode} (imported from schedule)`, // Placeholder - parsed.title includes section letter
      description: "Imported from schedule",
    });
  }

  // Extract section number from section code (e.g., "R04" -> 4, "01" -> 1)
  const sectionMatch = parsed.sectionCode.match(/(\d+)/);
  const sectionNumber = sectionMatch ? Number(sectionMatch[1]) : 1;

  // Map component to type
  const type = mapComponentToType(parsed.component);

  // Process meetings
  const meetingTimes = [];
  let maxCapacity = 20;
  let instructionMode = InstructionMode.IN_PERSON;

  for (const meeting of parsed.meetings) {
    // Map days to enum values, then convert to strings for schema
    const weekdays = meeting.days.map(mapDayToEnum).map(String);

    // Handle special cases (APPT, ONLINE)
    if (meeting.days.length === 0) {
      if (meeting.building === "ONLINE" || meeting.room === "ONLINE") {
        // Online course - no weekdays
      } else {
        // APPT scheduling
        weekdays.push(String(DayOfWeek.APPT));
      }
    }

    // Parse times
    const timeStart = parseTimeToDate(meeting.timeStart);
    const timeEnd = parseTimeToDate(meeting.timeEnd);

    // Determine instruction mode for this meeting
    const meetingMode = determineInstructionMode(meeting);
    if (meetingMode === InstructionMode.REMOTE) {
      instructionMode = InstructionMode.REMOTE;
    } else if (instructionMode === InstructionMode.IN_PERSON && meetingMode === InstructionMode.HYBRID) {
      instructionMode = InstructionMode.HYBRID;
    }

    // Find or create location and get capacity
    let locationId: string | undefined;
    let capacity = 20;

    if (meeting.building && meeting.room && meeting.building !== "ONLINE" && meeting.building !== "TBA") {
      debugLog(`    Looking up/creating location: ${meeting.building} ${meeting.room}`);
      locationId = await findOrCreateLocationId(meeting.building, meeting.room);
      debugLog(`      Location ID: ${locationId || "NOT FOUND"}`);
      const capacityInfo = await calculateCapacity(meeting.building, meeting.room);
      capacity = capacityInfo.capacity;
      debugLog(`      Capacity: ${capacity}`);
      maxCapacity = Math.max(maxCapacity, capacity);
    } else {
      debugLog(`    Skipping location lookup (building: "${meeting.building}", room: "${meeting.room}")`);
    }

    // Build meeting time object with location
    const meetingTime: Record<string, unknown> = {
      timeStart,
      timeEnd,
      weekdays,
    };

    if (locationId) {
      meetingTime.location = locationId;
    }

    meetingTimes.push(meetingTime);
    debugLog(`    Meeting time object: ${JSON.stringify(meetingTime, null, 2)}`);
  }

  // Find all unique instructors across all meetings
  const allInstructorNames = new Set<string>();
  for (const meeting of parsed.meetings) {
    for (const name of meeting.instructors) {
      if (name && name !== "TBA") {
        allInstructorNames.add(name);
      }
    }
  }

  const { ids: instructorIds, warnings: instructorWarnings } = await findInstructorIds(Array.from(allInstructorNames));

  warnings.push(...instructorWarnings.map((w) => `Class ${classNbr}: ${w}`));

  // Calculate waitlist capacity
  const waitlistCapacity = Math.ceil(maxCapacity * 0.2);

  // Build document update
  const data: Record<string, unknown> = {
    classNbr, // The 5-digit class number (or synthetic ID for header sections)
    semester: semesterId,
    course: courseCode,
    sectionNumber,
    type,
    capacity: maxCapacity,
    waitlistCapacity,
    instructionMode,
    courseStatus: CourseStatus.OPEN,
    meetingTimes,
  };

  if (instructorIds.length > 0) {
    data.instructors = instructorIds;
  }

  // ASSOCIATED SECTIONS: Include associatedSections array if present
  // This temporarily stores classNbr strings; import.ts will resolve them to ObjectIds in a second pass
  // Example: LEC 01 (synthetic ID 1000001) -> ["12345", "12346"] (classNbrs of REC sections)
  if (parsed.associatedSections && parsed.associatedSections.length > 0) {
    data.associatedSections = parsed.associatedSections; // Keep as strings for now
    debugLog(`  Associated sections (will be resolved to ObjectIds): ${parsed.associatedSections.join(", ")}`);
  }

  return {
    data,
    warnings,
    capacity: maxCapacity,
  };
}

/**
 * Group sections by class number to handle multi-meeting cases
 */
export function groupSectionsByClassNbr(sections: ParsedSection[]): Map<string, ParsedSection> {
  const grouped = new Map<string, ParsedSection>();

  for (const section of sections) {
    if (!section.classNbr) continue;

    const existing = grouped.get(section.classNbr);
    if (existing) {
      // Merge meetings
      existing.meetings.push(...section.meetings);
    } else {
      grouped.set(section.classNbr, { ...section });
    }
  }

  return grouped;
}

/**
 * Implementation Details:
 * 1. Location Handling:
 *    - If a location is not found, it creates a temporary location with `capacity: -1` to indicate it is imported.
 *    - Special cases like "ONLINE" and "TBA" are skipped during location creation.
 *
 * 2. MeetingTime Schema Population:
 *    - Each meeting time includes the `location` field (ObjectId reference).
 *    - The `location` is either fetched from the database or created temporarily.
 *
 * 3. Temporary User Identification:
 *    - Temporary instructors have emails prefixed with `IMPORTED.` (e.g., `IMPORTED.name@stonybrook.edu`).
 *    - Temporary instructors use negative SBU_IDs to avoid conflicts with real IDs.
 *
 * 4. Logging:
 *    - Logs are added for creating temporary locations and instructors.
 *    - Meeting time objects are logged for debugging purposes.
 */

// [ ] Implement logic to add and assign associatedSections (reference by 5-digit id)
// [ ] Handle different section types: LEC, LAB, REC, TUT, SEM as standalone or associated sections
// [ ] Parse APPT scheduling properly with DayOfWeek.APPT enum
// [ ] Currently creating a course document if the course does not exist when importing data.
//    If the course already exists, the import process should reference the existing course via its _id
// [ ] Consider parsing and storing individual course start/end dates from PDF (e.g., "25-AUG-2025" to "18-DEC-2025")
//    Currently assumes all courses follow semester schedule
