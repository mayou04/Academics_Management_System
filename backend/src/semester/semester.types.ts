import { Term } from "@shared/_legacy";

/** Represents a specific academic term (semester) */
export type Semester = {
  _id: string; // TODO: we don't need to pass the _id around??
  semesterId: number;
  term: Term;
  year: number;
  majorMinorChangeStart: Date;
  majorMinorChangeEnd: Date;
  semesterStart: Date;
  semesterEnd: Date;
  courseWithdrawalEnd: Date;
  waitlistProcessEnd: Date;
  waitlistDate: Date;
  GPNCSelectionEnd: Date;
  lateRegistration: Date;
  advancedRegistrationBegins: Date;
};
