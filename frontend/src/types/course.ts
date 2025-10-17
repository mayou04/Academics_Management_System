import type { DayOfWeek } from "@app-types/enums";

// MeetingTime sub-schema
export interface MeetingTime {
  timeStart: Date | string;
  timeEnd: Date | string;
  weekdays: DayOfWeek[];
  location: string; // Location ObjectId or string
}

// Main Course interface
export interface Course {
  id: string; // Course code, e.g., "CSE300"
  department: string;
  number: number;
  credits: number;
  requisite: unknown; // TODO
  sbcs: string[]; // Array of SBC codes
  name: string;
  description: string;
  antirequisites?: string;
  prerequisites?: string;
  corequisites?: string;
  advisoryPrerequisites?: string;
}
