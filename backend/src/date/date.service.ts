import { EventEmitter } from "events";

export type DateMode = "real" | "manual";

type DateChangeEvent = {
  previous: Date;
  current: Date;
  mode: DateMode;
};

let emitter = new EventEmitter();
let mode: DateMode = "real";
let currentDate: Date = new Date();

function updateDate(date: Date | null = null): Date {
  if (mode === "manual" && date) {
    emitChange(currentDate, date);
    currentDate = date;
    return currentDate;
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

function onDateChange(listener: (event: DateChangeEvent) => void) {
  emitter.on("dateChange", listener);
}

function offDateChange(listener: (event: DateChangeEvent) => void) {
  emitter.off("dateChange", listener);
}

export default {
  updateDate,
  setManual,
  setReal,
  now: () => currentDate,
  getMode: () => mode,
  onDateChange: onDateChange,
  offDateChange: offDateChange,
};
