/**
 * Maps ParsedSection DTOs to CourseSection Mongoose documents
 * Handles enum mapping, capacity calculation, and location lookup
 */

import { LocationModel } from "@/db/course.schema";
import { UserModel, InstructorModel } from "@/db/user.schema";
import { debugLog, debugWarn } from "@/utils/scheduleImportDebug";
import type { ParsedSection } from "@/scraper/parser-pdfjs";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus, UserRole } from "@app-types/enums";
import { generateUniqueSBU_ID } from "@/users/user.repository";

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
 *
 * TP: Claude Sonnet 4.5. Summarize rules base on prompt.
 * CLASSIFICATION RULES:
 *
 * IN-PERSON (for a single meeting):
 *   - Real days + Real time + Real location (building & room)
 *   - APPT (empty days) + TBA time + Real location → IN_PERSON
 *
 * REMOTE (for a single meeting):
 *   - FLEX (empty days) + TBA time + ONLINE location → REMOTE
 *   - Real/APPT days + TBA time + ONLINE location → REMOTE
 *   - Real days + Real time + ONLINE location → REMOTE (scheduled online = still remote)
 *   - APPT (empty days) + TBA time + TBA location → REMOTE (default for now)
 *
 * HYBRID (ONLY at section level, not single meeting):
 *   This only appears when there are multiple lines for one section, where:
 *   - Has both ONLINE and real location entries → HYBRID
 *   - FLEX + ONLINE + (other meeting with real location) → HYBRID
 *   - Mix of REMOTE and IN_PERSON meetings → HYBRID
 *
 * Note: This function evaluates a SINGLE meeting and returns ONLY IN_PERSON or REMOTE.
 * Section-level HYBRID mode is determined in the caller by combining individual meeting modes.
 */
function determineInstructionMode(meeting: ParsedSection["meetings"][0]): InstructionMode {
  const hasOnlineLocation = meeting.building === "ONLINE" || meeting.room === "ONLINE";
  const hasRealLocation = meeting.building && meeting.building !== "ONLINE" && meeting.building !== "TBA";
  const hasRealTime = !!meeting.timeStart;
  const hasRealDays = meeting.days.length > 0;

  // CASE 1: ONLINE location (with or without real time) → REMOTE
  // This includes both async online (TBA time) and scheduled online sessions (real time)
  if (hasOnlineLocation) {
    return InstructionMode.REMOTE;
  }

  // CASE 2: Real location (regardless of days/time) → IN_PERSON
  // This covers: APPT + TBA time + Real location
  if (hasRealLocation) {
    return InstructionMode.IN_PERSON;
  }

  // CASE 3: APPT/FLEX + TBA time + TBA location → REMOTE (default)
  if (!hasRealDays && !hasRealTime && !hasRealLocation) {
    return InstructionMode.REMOTE;
  }

  // CASE 4: Real days + Real time + No location (edge case, treat as remote)
  if (hasRealDays && hasRealTime) {
    return InstructionMode.REMOTE;
  }

  // DEFAULT: IN_PERSON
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
      const SBU_ID = await generateUniqueSBU_ID();

      // Generate a temporary email from name with IMPORTED prefix to indicate it's from schedule import
      const emailSafeName = trimmedName.toLowerCase().replace(/[^a-z0-9]/g, ".");

      try {
        const newInstructor = await InstructorModel.create({
          SBU_ID: SBU_ID,
          name: trimmedName,
          email: `${emailSafeName}@stonybrook.edu`,
          role: UserRole.Instructor,
          schedules: new Map(), // Empty schedules map for new instructor
          permissionRequests: [], // Empty permission requests array
          incompleteDeadlineRequests: [], // Empty incomplete deadline requests array
        });

        ids.push(newInstructor._id.toString());
        warnings.push(`Created temporary instructor: ${trimmedName} (SBU_ID: ${SBU_ID})`);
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

  // NOTE: Course creation is handled by schedule.import.ts via findOrCreateCourse()
  // This mapper should NOT create courses directly (violates repository pattern)

  // Extract section number from section code (e.g., "R04" -> 4, "01" -> 1)
  const sectionMatch = parsed.sectionCode.match(/(\d+)/);
  const sectionNumber = sectionMatch ? Number(sectionMatch[1]) : 1;

  // Map component to type
  const type = mapComponentToType(parsed.component);

  // Process meetings
  const meetingTimes: Array<Record<string, unknown>> = [];
  let maxCapacity = 0;
  let instructionMode: InstructionMode | null = null; // Start as null, set by first meeting

  for (const meeting of parsed.meetings) {
    // Map days to enum values, then convert to strings for schema
    const weekdays = meeting.days.map(mapDayToEnum).map(String);

    // Note: When meeting.days is empty (APPT or FLEX from PDF), weekdays will be []
    // We leave it empty rather than guessing whether it's APPT or FLEX, since the
    // parser doesn't preserve that distinction (both return empty array)

    // Parse times
    const timeStart = parseTimeToDate(meeting.timeStart);
    const timeEnd = parseTimeToDate(meeting.timeEnd);

    // Determine instruction mode for this meeting
    const meetingMode = determineInstructionMode(meeting);

    // Section-level mode logic (combining multiple meetings):
    // Individual meetings are ONLY IN_PERSON or REMOTE.
    // Section becomes HYBRID when it has BOTH types of meetings.
    if (instructionMode === null) {
      // First meeting: initialize section mode
      instructionMode = meetingMode;
    } else if (instructionMode !== meetingMode && instructionMode !== InstructionMode.HYBRID) {
      // Different mode from previous meeting(s) → section is HYBRID
      instructionMode = InstructionMode.HYBRID;
    }
    // If already HYBRID or same mode, keep current instructionMode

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

      // Ignore placeholder/temporary locations which use negative capacity (created during import)
      // and only consider positive capacities when computing the section capacity.
      if (typeof capacity === "number" && capacity > 0) {
        maxCapacity = Math.max(maxCapacity, capacity);
      }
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

    // Check for duplicates: compare timeStart, timeEnd (by timestamp), weekdays, and location
    const isDuplicate = meetingTimes.some((existing) => {
      const e = existing as {
        timeStart?: Date;
        timeEnd?: Date;
        weekdays?: string[];
        location?: string;
      };

      const eStart = e.timeStart instanceof Date ? e.timeStart.getTime() : undefined;
      const eEnd = e.timeEnd instanceof Date ? e.timeEnd.getTime() : undefined;
      const nStart = timeStart instanceof Date ? timeStart.getTime() : undefined;
      const nEnd = timeEnd instanceof Date ? timeEnd.getTime() : undefined;

      const sameTime = eStart === nStart && eEnd === nEnd;
      const sameWeekdays = JSON.stringify(e.weekdays || []) === JSON.stringify(weekdays || []);
      const sameLocation = (e.location as string | undefined) === locationId;
      return sameTime && sameWeekdays && sameLocation;
    });

    if (!isDuplicate) {
      meetingTimes.push(meetingTime);
      debugLog(`    Meeting time object: ${JSON.stringify(meetingTime, null, 2)}`);
    } else {
      debugLog(`    Skipping duplicate meeting: ${JSON.stringify(meetingTime, null, 2)}`);
    }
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

  // If never discovered any positive capacity across meetings, fall back to default 20
  if (maxCapacity <= 0) maxCapacity = 20;

  // Calculate waitlist capacity
  const waitlistCapacity = Math.ceil(maxCapacity * 0.2);

  // If no meetings were processed, default to IN_PERSON (edge case)
  if (instructionMode === null) {
    instructionMode = InstructionMode.IN_PERSON;
  }

  // Build document update
  const data: Record<string, unknown> = {
    classNbr, // The 5-digit class number (or synthetic ID for header sections)
    semester: semesterId,
    course: courseCode, // always a string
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
 *    - Special cases like "ONLINE" and "TBA" are skipped during location creation. And MeetingTime will have empty location field
 *
 * 2. Temporary User Identification:
 *    - Temporary instructors don't have any special prefix or field to indicate they are created during import schedule.
 *
 * 3. Instruction Mode Determination:
 *    - The function `determineInstructionMode` evaluates each meeting individually to classify it as IN_PERSON or REMOTE.
 *    - The overall section instruction mode is determined by combining the modes of all meetings, resulting in HYBRID if both types are present.
 *    - In data document, different meeting time are store sperately in the meetingTimes array.
 *    - for online asynchronous sections, the meetingTimes will only have an element with empty weekdays array (no timeStart/timeEnd)
 *    - for online synchronous sections, meetingTimes will have timeStart/timeEnd/weekdays but no location
 *    - Days as APPT are treated as REMOTE.
 */
