/**
 * Debug helpers for schedule import pipeline.
 *
 * Flags:
 * - SCHEDULE_IMPORT_CONSOLE_DEBUG: enable console logs for importer/mapper when true/1/on/yes
 * - SCHEDULE_IMPORT_LOGGER_DEBUG: enable ImportLogger ONLY if console debug is also enabled
 */

function truthyEnv(value: unknown): boolean {
  if (value === undefined || value === null) return false;
  const s = String(value).trim().toLowerCase();
  return s === "1" || s === "true" || s === "on" || s === "yes";
}

export function isScheduleImportConsoleDebug(): boolean {
  return truthyEnv(process.env.SCHEDULE_IMPORT_CONSOLE_DEBUG);
}

export function isScheduleImportLoggerDebug(): boolean {
  // Logger is only allowed when console debug is enabled
  return isScheduleImportConsoleDebug() && truthyEnv(process.env.SCHEDULE_IMPORT_LOGGER_DEBUG);
}

export function debugLog(...args: unknown[]) {
  if (isScheduleImportConsoleDebug()) {
    console.log(...args);
  }
}

export function debugWarn(...args: unknown[]) {
  if (isScheduleImportConsoleDebug()) {
    console.warn(...args);
  }
}

export function debugError(...args: unknown[]) {
  if (isScheduleImportConsoleDebug()) {
    console.error(...args);
  }
}
