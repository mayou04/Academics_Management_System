import { EventEmitter } from "events";
import { DateMode, DateChangePayload } from "@shared/dateChange";

let emitter = new EventEmitter();
let mode: DateMode = "real";
let currentDate: Date = new Date();
let manualDate: Date | null = null;

function now(): Date {
  if (mode === "manual" && manualDate) {
    return new Date(manualDate); // Return a copy, not the reference
  }
  // In real mode, update currentDate and emit changes if time has passed
  const newDate = new Date();
  emitChange(currentDate, newDate);
  currentDate = newDate;
  return new Date(currentDate); // Return a copy, not the reference
}

function updateDate(date: Date | null = null): Date {
  if (mode === "manual") {
    if (!date) return manualDate || new Date();
    emitChange(manualDate || new Date(), date);
    manualDate = date;
    return manualDate;
  }
  const newDate = new Date();
  emitChange(currentDate, newDate);
  currentDate = newDate;
  return currentDate;
}

function emitChange(previous: Date, current: Date) {
  if (previous.getTime() === current.getTime()) return;

  emitter.emit("dateChange", { previous, current, mode });
}

function setManual() {
  mode = "manual";
}

function setReal() {
  mode = "real";
}

function onDateChange(listener: (event: DateChangePayload) => void) {
  emitter.on("dateChange", listener);
}

function offDateChange(listener: (event: DateChangePayload) => void) {
  emitter.off("dateChange", listener);
}

export default {
  updateDate,
  setManual,
  setReal,
  now,
  getMode: () => mode,
  onDateChange: onDateChange,
  offDateChange: offDateChange,
};
