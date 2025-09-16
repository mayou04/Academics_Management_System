import { Grade } from "@/types/models.types";

// Simulated MongoDB Table for Grades
export const grades: Grade[] = [
  { gradeSymbol: "A", gpaValue: 4.00, includeInGpa: true, isPassing: true },
  { gradeSymbol: "A-", gpaValue: 3.67, includeInGpa: true, isPassing: true },
  { gradeSymbol: "B+", gpaValue: 3.33, includeInGpa: true, isPassing: true },
  { gradeSymbol: "B", gpaValue: 3.00, includeInGpa: true, isPassing: true },
  { gradeSymbol: "B-", gpaValue: 2.67, includeInGpa: true, isPassing: true },
  { gradeSymbol: "C+", gpaValue: 2.33, includeInGpa: true, isPassing: true },
  { gradeSymbol: "C", gpaValue: 2.00, includeInGpa: true, isPassing: true },
  { gradeSymbol: "C-", gpaValue: 1.67, includeInGpa: true, isPassing: true },
  { gradeSymbol: "D+", gpaValue: 1.33, includeInGpa: true, isPassing: true },
  { gradeSymbol: "D", gpaValue: 1.00, includeInGpa: true, isPassing: true },
  { gradeSymbol: "F", gpaValue: 0.00, includeInGpa: true, isPassing: false },
  { gradeSymbol: "P", gpaValue: 0.00, includeInGpa: false, isPassing: true },
  { gradeSymbol: "R", gpaValue: 0.00, includeInGpa: false, isPassing: true },
  { gradeSymbol: "S", gpaValue: 0.00, includeInGpa: false, isPassing: true },
  { gradeSymbol: "I", gpaValue: 0.00, includeInGpa: false, isPassing: false },
  { gradeSymbol: "NC", gpaValue: 0.00, includeInGpa: false, isPassing: false },
  { gradeSymbol: "NR", gpaValue: 0.00, includeInGpa: false, isPassing: false },
  { gradeSymbol: "Q", gpaValue: 0.00, includeInGpa: false, isPassing: false },
  { gradeSymbol: "U", gpaValue: 0.00, includeInGpa: false, isPassing: false },
  { gradeSymbol: "W", gpaValue: 0.00, includeInGpa: false, isPassing: false },
];

export async function getGradeBySymbol(gradeSymbol: string): Promise<Grade | undefined> {
  return grades.find(g => g.gradeSymbol === gradeSymbol);
}