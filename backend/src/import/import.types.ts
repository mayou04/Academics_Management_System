import { ProgramType } from "@shared/academic";
import { GradeSymbol } from "@shared/grades";

export interface ImportClass {
  class_id: number; // section.classNumber
  department: string; // course.department
  course_num: number; // course.number
  section: string; // section.sectionNumber
  semester: string; // section.semesterId (SemesterTerm)
  year: number; // section.semesterId
  credits: number; // StudentSemesterEntry.attemptedCredits
  GPNC: string | null; // StudentSemesterEntry.GPNC (GradeSymbol)
  grade: string | null; // StudentSemesterEntry.gradeSymbol (GradeSymbol)
}

export interface ImportTransferClass {
  class: string; // other uni's courseCode
  university: string; // other uni's name
  credits: number;
  department: string; // sbu's course.department
  course_num: number; // sbu's course.number
  grade: string; // (GradeSymbol)
}

export interface ImportStudentSemesterEntry {
  _classNumber?: number; // transfered class has it undefined
  _department: string;
  _courseNumber: number;
  _sectionNumber?: string; // transfered class has it undefined
  _semester: number;
  class?: string;
  credits: number;
  GPNC?: GradeSymbol;
  grade: GradeSymbol | undefined;
  university?: string;
  isTransfer: boolean;
}

// Planned course entry for future semesters
export interface ImportPlannedClass {
  _department: string;
  _courseNumber: number;
  _semester: number;
  credits: number;
}

// Account hold entry abstraction
export interface ImportAccountHold {
  type: string;
  description: string;
  department?: string;
  note?: string;
  placedAt?: Date | string;
  placedByUser?: string;
}

// Waiver entry abstraction
export interface ImportWaiver {
  type: string;
  description?: string;
  reason?: string;
  grantedAt?: Date | string;
  grantedByUser?: string;
  note?: string;
  target?: { course1: string; course2: string };
}

// Raw Program Abstraction
export interface RawProgram {
  type: ProgramType;
  code: string;
  degree: string;
  requirementVersion: number; // semester ID
}
