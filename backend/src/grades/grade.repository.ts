import type { Grade } from "@app-types";

// Simulated MongoDB Table for Grades
export const grades: Grade[] = [
  { symbol: "A", gpaValue: 4.0, includeInGpa: true, isPassing: true },
  { symbol: "A-", gpaValue: 3.67, includeInGpa: true, isPassing: true },
  { symbol: "B+", gpaValue: 3.33, includeInGpa: true, isPassing: true },
  { symbol: "B", gpaValue: 3.0, includeInGpa: true, isPassing: true },
  { symbol: "B-", gpaValue: 2.67, includeInGpa: true, isPassing: true },
  { symbol: "C+", gpaValue: 2.33, includeInGpa: true, isPassing: true },
  { symbol: "C", gpaValue: 2.0, includeInGpa: true, isPassing: true },
  { symbol: "C-", gpaValue: 1.67, includeInGpa: true, isPassing: true },
  { symbol: "D+", gpaValue: 1.33, includeInGpa: true, isPassing: true },
  { symbol: "D", gpaValue: 1.0, includeInGpa: true, isPassing: true },
  { symbol: "F", gpaValue: 0.0, includeInGpa: true, isPassing: false },
  { symbol: "P", gpaValue: 0.0, includeInGpa: false, isPassing: true },
  { symbol: "R", gpaValue: 0.0, includeInGpa: false, isPassing: true },
  { symbol: "S", gpaValue: 0.0, includeInGpa: false, isPassing: true },
  { symbol: "I", gpaValue: 0.0, includeInGpa: false, isPassing: false },
  { symbol: "NC", gpaValue: 0.0, includeInGpa: false, isPassing: false },
  { symbol: "NR", gpaValue: 0.0, includeInGpa: false, isPassing: false },
  { symbol: "Q", gpaValue: 0.0, includeInGpa: false, isPassing: false },
  { symbol: "U", gpaValue: 0.0, includeInGpa: false, isPassing: false },
  { symbol: "W", gpaValue: 0.0, includeInGpa: false, isPassing: false },
];

export async function getGradeBySymbol(symbol: string): Promise<Grade | undefined> {
  return grades.find((g) => g.symbol === symbol);
}
