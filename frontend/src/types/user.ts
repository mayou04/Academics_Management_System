/**
 * @deprecated Import `User` from `@types` instead
 */
export interface IUser {
  id: string;
  SBU_ID: number;
  name: string;
  email: string;
  role: string;
  major?: string;
  graduationTerm?: string | null;
  picture?: string | null | undefined;
  createdAt: string;
  updatedAt: string;
  academicRecord?: IAcademicRecord;
}

export interface IAcademicRecord {
  _id: string;
  programs: IProgram[];
  completedSemesters: IStudentSemester[];
  cumulativeGpa: number;
  cumulativeCredits: number;
  graduationTerm?: number;
  plannedSchedules: IStudentSemester[];
  standing?: string;
  accountHolds: IAccountHold[];
  waivedTimeConflicts: IWaiver[];
  declaredMajors?: string[];
  declaredMinors?: string[];
  plannedMajors?: string[];
  plannedMinors?: string[];
}

export interface IProgram {
  _id: string;
  type: string;
  name: string;
}

export interface IStudentSemester {
  _id: string;
  term: number;
  termGpa: number;
  credits: number;
  courses: IStudentSemesterEntry[];
  semester: number;
}

export interface IStudentSemesterEntry {
  _id: string;
  courseSection: ICourseSection | number;
  status: string;
  gradeSymbol?: string;
  workload?: number;
}

export interface ICourseSection {
  _id: number;
  course: string;
  sectionNumber: number;
  semester: number;
  meetingTimes: IMeetingTime[];
  instructors: string[];
}

export interface IMeetingTime {
  timeStart: Date;
  timeEnd: Date;
  weekdays: string[];
  location?: ILocation;
}

export interface ILocation {
  _id: string;
  building: string;
  room: string;
}

export interface IAccountHold {
  _id: string;
  description: string;
  type: string;
  placedAt: Date;
  department: string;
}

export interface IWaiver {
  _id: string;
  type: string;
  description: string;
}
