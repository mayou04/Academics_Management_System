// Term Enum
export enum SemesterTerm {
  Winter = 1,
  Spring = 5,
  SummerI = 6,
  SummerII = 7,
  Fall = 8,
  Transfer = 67, // Transfer Courses
}

// Utility: Get year and term from semester ID
export function getYearAndTermFromSemesterId(semId: number): { year: number; term: SemesterTerm } {
  if (semId === SemesterTerm.Transfer) return { year: 67, term: SemesterTerm.Transfer };

  const year = Math.floor(semId / 10) + 1900;
  const term = (semId % 10) as SemesterTerm;
  return { year, term };
}

// Utility: turn a string into its enum value
export function parseTermString(termStr: string): SemesterTerm | undefined {
  const normalized = termStr.trim().toLowerCase();
  switch (normalized) {
    case "winter":
      return SemesterTerm.Winter;
    case "spring":
      return SemesterTerm.Spring;
    case "summer i":
    case "summeri":
      return SemesterTerm.SummerI;
    case "summer ii":
    case "summerii":
      return SemesterTerm.SummerII;
    case "fall":
      return SemesterTerm.Fall;
    case "transfer":
      return SemesterTerm.Transfer;
    default:
      return undefined;
  }
}

// Utility: Get semester ID from year and term
export function getSemesterId(year: number | string, term: SemesterTerm | string): number {
  if (typeof year === "string") year = Number(year);
  if (typeof term === "string") term = parseTermString(term)!;

  if (term === SemesterTerm.Transfer) return SemesterTerm.Transfer;
  return (year - 1900) * 10 + term;
}

// Utility: Get semester ID from year and term as object
export function getSemesterIdFromObj(
  obj:
    | { year: number | string; term: SemesterTerm | string; semester?: SemesterTerm | string }
    | { year: number | string; term?: SemesterTerm | string; semester: SemesterTerm | string },
): number {
  const { year, term, semester } = obj;
  return getSemesterId(year, (term || semester)!);
}

// Utility: Get term name from term value
export function getTermName(term: SemesterTerm): string {
  if (term === SemesterTerm.Transfer) return "Transfer";
  switch (term) {
    case SemesterTerm.Winter:
      return "Winter";
    case SemesterTerm.Spring:
      return "Spring";
    case SemesterTerm.SummerI:
      return "Summer I";
    case SemesterTerm.SummerII:
      return "Summer II";
    case SemesterTerm.Fall:
      return "Fall";
    default:
      return "Unknown";
  }
}
