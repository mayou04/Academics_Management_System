// =====================
// Semester Utilities
// =====================
export enum Term {
  Winter = 1,
  Spring = 5, // Standard is often 4, but your requirement lists 5
  SummerI = 6,
  SummerII = 7,
  Fall = 8,
}

export const TERMS = [
  { label: "Winter", value: Term.Winter },
  { label: "Spring", value: Term.Spring },
  { label: "Summer I", value: Term.SummerI },
  { label: "Summer II", value: Term.SummerII },
  { label: "Fall", value: Term.Fall },
];

/**
 * Generates deterministic Semester ID
 * Format: (Year - 1900) + Term Code
 * Example: 2025 Fall -> 1258
 */
export function generateSemesterId(year: number, term: Term): number {
  const yearPrefix = year - 1900;
  // Math: 125 * 10 + 8 = 1258
  return yearPrefix * 10 + term;
}

/**
 * Inverse function: Decodes 1258 -> "Fall 2025"
 */
export function parseSemesterId(id: number) {
  const termCode = id % 10;
  const yearPrefix = Math.floor(id / 10);
  const year = yearPrefix + 1900;

  const termName = TERMS.find((t) => t.value === termCode)?.label || "Unknown";

  return { year, term: termName, label: `${termName} ${year}` };
}
