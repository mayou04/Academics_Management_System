// [IMPORT_LOGGER_REMOVE] create log file in schedule_log directory at workspace root
// [IMPORT_LOGGER_REMOVE] This entire file is related to temporary import logging and can be deleted later

import fs from "fs";
import path from "path";

export interface ImportLogEntry {
  timestamp: string;
  level: "info" | "warning" | "error" | "success";
  message: string;
  data?: unknown;
}

// [IMPORT_LOGGER_REMOVE] ImportLogger implementation used by schedule import
export class ImportLogger {
  private logEntries: ImportLogEntry[] = [];
  private logFilePath: string;
  private startTime: Date;
  private originalConsole: {
    log: typeof console.log;
    error: typeof console.error;
    warn: typeof console.warn;
  };
  private isCapturing = false;

  constructor(importType: string, identifier: string) {
    this.startTime = new Date();
    const timestamp = this.startTime.toISOString().replace(/[:.]/g, "-").replace("T", "_").split("Z")[0];
    const fileName = `${importType}_${identifier}_${timestamp}.log`;

    // Save original console methods
    this.originalConsole = {
      log: console.log,
      error: console.error,
      warn: console.warn,
    };

    // Create schedule_log directory at workspace root
    // Use process.cwd() to get workspace root (works in both CommonJS and ES modules)
    const workspaceRoot = process.cwd();
    const logDir = path.join(workspaceRoot, "schedule_log");

    try {
      if (!fs.existsSync(logDir)) {
        fs.mkdirSync(logDir, { recursive: true });
        this.originalConsole.log(`✅ Created log directory: ${logDir}`);
      }
    } catch (error) {
      this.originalConsole.error(`❌ Failed to create log directory ${logDir}:`, error);
    }

    this.logFilePath = path.join(logDir, fileName);
    this.originalConsole.log(`📝 Log file will be saved to: ${this.logFilePath}`);

    // Write initial header
    this.info(`Import started: ${importType}`, { identifier, startTime: this.startTime.toISOString() });
  }

  /**
   * Start capturing all console output
   */
  startCapture() {
    if (this.isCapturing) return;

    this.isCapturing = true;

    console.log = (...args: unknown[]) => {
      this.originalConsole.log(...args);
      const message = args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg, null, 2))).join(" ");
      this.raw(message);
    };

    console.error = (...args: unknown[]) => {
      this.originalConsole.error(...args);
      const message = args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg, null, 2))).join(" ");
      this.raw(`ERROR: ${message}`);
    };

    console.warn = (...args: unknown[]) => {
      this.originalConsole.warn(...args);
      const message = args.map((arg) => (typeof arg === "string" ? arg : JSON.stringify(arg, null, 2))).join(" ");
      this.raw(`WARNING: ${message}`);
    };
  }

  /**
   * Stop capturing console output and restore original methods
   */
  stopCapture() {
    if (!this.isCapturing) return;

    console.log = this.originalConsole.log;
    console.error = this.originalConsole.error;
    console.warn = this.originalConsole.warn;
    this.isCapturing = false;
  }

  private log(level: ImportLogEntry["level"], message: string, data?: unknown) {
    const entry: ImportLogEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data,
    };

    this.logEntries.push(entry);

    // Also log to console
    const consoleMessage = `[${level.toUpperCase()}] ${message}`;
    switch (level) {
      case "error":
        console.error(consoleMessage, data !== undefined ? data : "");
        break;
      case "warning":
        console.warn(consoleMessage, data !== undefined ? data : "");
        break;
      case "success":
        console.log(`✅ ${message}`, data !== undefined ? data : "");
        break;
      default:
        console.log(consoleMessage, data !== undefined ? data : "");
    }
  }

  /**
   * Log a raw message that was already logged to console
   * Useful for capturing existing console.log output
   */
  raw(message: string, data?: unknown) {
    const entry: ImportLogEntry = {
      timestamp: new Date().toISOString(),
      level: "info",
      message,
      data,
    };
    this.logEntries.push(entry);
  }

  info(message: string, data?: unknown) {
    this.log("info", message, data);
  }

  warning(message: string, data?: unknown) {
    this.log("warning", message, data);
  }

  error(message: string, data?: unknown) {
    this.log("error", message, data);
  }

  success(message: string, data?: unknown) {
    this.log("success", message, data);
  }

  async finalize(result: { success: boolean; summary: string; stats?: unknown }) {
    // Stop capturing console before finalizing
    this.stopCapture();

    const endTime = new Date();
    const duration = (endTime.getTime() - this.startTime.getTime()) / 1000;

    const finalData = {
      ...(typeof result.stats === "object" && result.stats !== null ? result.stats : {}),
      duration: `${duration.toFixed(2)}s`,
      endTime: endTime.toISOString(),
    };

    this.log(result.success ? "success" : "error", `Import completed: ${result.summary}`, finalData);

    // Write all logs to file
    try {
      const logContent = this.formatLogsForFile();
      await fs.promises.writeFile(this.logFilePath, logContent, "utf-8");
      this.originalConsole.log(`\n📝 Full import log saved to: ${this.logFilePath}`);
    } catch (error) {
      this.originalConsole.error(`❌ Failed to write log file to ${this.logFilePath}:`, error);
      throw error;
    }
  }

  private formatLogsForFile(): string {
    const lines: string[] = [];
    lines.push("=".repeat(80));
    lines.push("SCHEDULE IMPORT LOG");
    lines.push("=".repeat(80));
    lines.push("");

    for (const entry of this.logEntries) {
      const levelMarker =
        entry.level === "error" ? "❌" : entry.level === "warning" ? "⚠️" : entry.level === "success" ? "✅" : "ℹ️";

      lines.push(`${entry.timestamp} [${entry.level.toUpperCase()}] ${levelMarker} ${entry.message}`);

      if (entry.data) {
        const dataStr = typeof entry.data === "string" ? entry.data : JSON.stringify(entry.data, null, 2);
        // Indent data for readability
        const indentedData = dataStr
          .split("\n")
          .map((line) => `    ${line}`)
          .join("\n");
        lines.push(indentedData);
        lines.push("");
      }
    }

    lines.push("");
    lines.push("=".repeat(80));
    lines.push("END OF LOG");
    lines.push("=".repeat(80));

    return lines.join("\n");
  }

  getLogFilePath(): string {
    return this.logFilePath;
  }

  getLogEntries(): ImportLogEntry[] {
    return [...this.logEntries];
  }
}
