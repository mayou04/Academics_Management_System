import { Term } from "@shared/_legacy";

/**
 * Parse semesterId (1XXY format) into year and term
 *
 * Format: 1XXY where:
 * - 1: Fixed prefix
 * - XX: Last 2 digits of year (e.g., 25 for 2025)
 * - Y: Term code (1=Winter, 5=Spring, 6=Summer I, 7=Summer II, 8=Fall)
 *
 * @param semesterId - Numeric semester ID (e.g., 1258 for Fall 2025)
 * @returns Object containing year and term
 *
 * @example
 * parseSemesterId(1258) // { year: 2025, term: Term.FALL }
 * parseSemesterId(1255) // { year: 2025, term: Term.SPRING }
 */
export function parseSemesterId(semesterId: number): { year: number; term: Term } {
  const year = Math.floor(semesterId / 10) + 1900;
  const termNum = semesterId % 10;

  let term: Term;
  switch (termNum) {
    case 1:
      term = Term.WINTER;
      break;
    case 5:
      term = Term.SPRING;
      break;
    case 6:
      term = Term.SUMMER_I;
      break;
    case 7:
      term = Term.SUMMER_II;
      break;
    case 8:
      term = Term.FALL;
      break;
    default:
      term = Term.FALL; // Fallback
  }

  return { year, term };
}

/**
 * Generate semesterId from year and term
 * Inverse of parseSemesterId
 *
 * @param year - Full year (e.g., 2025)
 * @param term - Term enum value
 * @returns Numeric semester ID in 1XXY format
 *
 * @example
 * generateSemesterId(2025, Term.FALL) // 1258
 * generateSemesterId(2025, Term.SPRING) // 1255
 */
export function generateSemesterId(year: number, term: Term): number {
  const yearSuffix = year % 100;

  let termCode: number;
  switch (term) {
    case Term.WINTER:
      termCode = 1;
      break;
    case Term.SPRING:
      termCode = 5;
      break;
    case Term.SUMMER_I:
      termCode = 6;
      break;
    case Term.SUMMER_II:
      termCode = 7;
      break;
    case Term.FALL:
      termCode = 8;
      break;
    default:
      termCode = 8; // Fallback to Fall
  }

  return 1000 + yearSuffix * 10 + termCode;
}
