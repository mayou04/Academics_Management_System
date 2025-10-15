/**
 * Maps ParsedSection DTOs to CourseSection Mongoose documents
 * Handles enum mapping, capacity calculation, and location lookup
 */

import { Course, Location } from "@/db/course.schema";
import { User } from "@/db/user.schema";
import { DayOfWeek, CourseSectionType, InstructionMode, CourseStatus } from "@/types/enums";
import type { ParsedSection } from "./parser-pdfjs";

// Cache for room capacity data
let roomCapacityCache: Map<string, { building: string; room: string; capacity: number }> | null = null;

async function loadRoomCapacities(): Promise<Map<string, { building: string; room: string; capacity: number }>> {
  if (roomCapacityCache) {
    return roomCapacityCache;
  }

  try {
    const locations = await Location.find({}, { building: 1, room: 1, capacity: 1 }).exec();
    roomCapacityCache = new Map();

    for (const loc of locations) {
      const key = `${loc.building}:${loc.room}`;
      roomCapacityCache.set(key, {
        building: loc.building,
        room: loc.room,
        capacity: loc.capacity,
      });
    }

    console.log(`Loaded ${roomCapacityCache.size} room capacities from database`);
    return roomCapacityCache;
  } catch (error) {
    console.warn("Could not load room capacities from database:", error);
    return new Map();
  }
}

async function findLocationId(building?: string, room?: string): Promise<string | undefined> {
  if (!building || !room) {
    return undefined;
  }

  try {
    const location = await Location.findOne({ building, room });
    return location?._id.toString();
  } catch (error) {
    console.warn(`Failed to find location ${building} ${room}:`, error);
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
 */
function mapDayToEnum(day: "M" | "T" | "W" | "R" | "F"): DayOfWeek {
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
    // APPT or TBA
    return InstructionMode.HYBRID;
  }

  if (!meeting.timeStart && !meeting.building && !meeting.room) {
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
      console.warn(`Unknown component type: ${component}, defaulting to LEC`);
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
 * Find instructor by name (case-insensitive)
 */
async function findInstructorIds(instructorNames: string[]): Promise<{
  ids: string[];
  warnings: string[];
}> {
  const ids: string[] = [];
  const warnings: string[] = [];

  for (const name of instructorNames) {
    if (!name || name === "TBA") continue;

    const instructors = await User.find({
      name: { $regex: new RegExp(`^${name.trim()}$`, "i") },
      role: "instructor",
    }).exec();

    if (instructors.length === 0) {
      warnings.push(`Instructor "${name}" not found in user database`);
    } else if (instructors.length > 1) {
      warnings.push(`Multiple instructors named "${name}" found, using first match`);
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

  if (!parsed.classNbr) {
    throw new Error("Cannot map section without class number");
  }

  const classNbr = Number(parsed.classNbr);
  const courseId = `${parsed.subject}${parsed.courseNumber}`;

  // Ensure Course exists
  const existingCourse = await Course.findById(courseId).exec();
  if (!existingCourse) {
    // Create minimal placeholder course
    await Course.create({
      _id: courseId,
      department: parsed.subject,
      number: Number(parsed.courseNumber),
      credits: 0,
      requisite: {},
      sbcs: [],
      name: parsed.title || courseId,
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
    // Map days
    const weekdays = meeting.days.map(mapDayToEnum);

    // Handle special cases (APPT, ONLINE)
    if (meeting.days.length === 0) {
      if (meeting.building === "ONLINE" || meeting.room === "ONLINE") {
        // Online course - no weekdays
      } else {
        // APPT scheduling
        weekdays.push(DayOfWeek.APPT);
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

    // Find location and capacity
    let locationId: string | undefined;
    let capacity = 20;

    if (meeting.building && meeting.room && meeting.building !== "ONLINE" && meeting.building !== "TBA") {
      locationId = await findLocationId(meeting.building, meeting.room);
      const capacityInfo = await calculateCapacity(meeting.building, meeting.room);
      capacity = capacityInfo.capacity;
      maxCapacity = Math.max(maxCapacity, capacity);
    }

    meetingTimes.push({
      timeStart,
      timeEnd,
      weekdays,
      ...(locationId && { location: locationId }),
    });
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
    semester: semesterId,
    course: courseId,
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
