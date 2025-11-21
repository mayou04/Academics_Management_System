export interface Grade {
  gpaValue: number;
  includeInGpa: boolean;
  isPassing: boolean;
}

export const gradesTable = {
  A: { gpaValue: 4.0, includeInGpa: true, isPassing: true },
  "A-": { gpaValue: 3.67, includeInGpa: true, isPassing: true },
  "B+": { gpaValue: 3.33, includeInGpa: true, isPassing: true },
  B: { gpaValue: 3.0, includeInGpa: true, isPassing: true },
  "B-": { gpaValue: 2.67, includeInGpa: true, isPassing: true },
  "C+": { gpaValue: 2.33, includeInGpa: true, isPassing: true },
  C: { gpaValue: 2.0, includeInGpa: true, isPassing: true },
  "C-": { gpaValue: 1.67, includeInGpa: true, isPassing: true },
  "D+": { gpaValue: 1.33, includeInGpa: true, isPassing: true },
  D: { gpaValue: 1.0, includeInGpa: true, isPassing: true },
  F: { gpaValue: 0.0, includeInGpa: true, isPassing: false },
  P: { gpaValue: 0.0, includeInGpa: false, isPassing: true },
  R: { gpaValue: 0.0, includeInGpa: false, isPassing: true },
  S: { gpaValue: 0.0, includeInGpa: false, isPassing: true },
  I: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
  NC: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
  NR: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
  Q: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
  U: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
  W: { gpaValue: 0.0, includeInGpa: false, isPassing: false },
} as const;

export const GradeSymbols = Object.keys(gradesTable) as Array<keyof typeof gradesTable>;
export type GradeSymbol = keyof typeof gradesTable;

export function getGradeBySymbol(symbol: GradeSymbol | null | undefined): Grade | undefined {
  if (!symbol) return undefined;
  return gradesTable[symbol as GradeSymbol];
}

export function isGradeSymbol(val: unknown): val is GradeSymbol {
  return typeof val === "string" && val in gradesTable;
}

export function parseGradeString(gradeStr: string): GradeSymbol | undefined {
  const normalized = gradeStr.trim().toUpperCase();
  return isGradeSymbol(normalized) ? (normalized as GradeSymbol) : undefined;
}
