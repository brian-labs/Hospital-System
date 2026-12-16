import type { DoctorUnavailability, Schedule, ScheduleDay } from "./types";

const DAYS: ScheduleDay[] = [
  "SUNDAY",
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

const SLOT_MINUTES = 30;

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

/** Today's date as YYYY-MM-DD in the user's own time zone. */
export function todayIso(): string {
  const d = new Date();
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The backend sends times as 09:00:00; the UI shows 09:00. */
export function hhmm(time: string): string {
  return time.slice(0, 5);
}

function toMinutes(time: string): number {
  const [hours, minutes] = hhmm(time).split(":").map(Number);
  return hours * 60 + minutes;
}

function fromMinutes(total: number): string {
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * Half-hour slots a doctor can still be booked for on a date: inside an AVAILABLE
 * schedule block for that weekday, not already taken, and not in the past.
 * This mirrors the backend rules, which stay the authority.
 */
export function freeSlots(
  schedules: Schedule[],
  date: string,
  takenTimes: string[],
  unavailability: DoctorUnavailability[] = [],
): string[] {
  const today = todayIso();
  if (date < today) return [];

  const now = new Date();
  const nowMinutes = date === today ? now.getHours() * 60 + now.getMinutes() : -1;
  const day = DAYS[new Date(`${date}T12:00:00`).getDay()];
  const taken = new Set(takenTimes.map(hhmm));
  const slots = new Set<string>();
const off = unavailability.filter((item) => item.unavailableDate === date);

  for (const block of schedules) {
    if (block.scheduleDay !== day || block.status !== "AVAILABLE") continue;
    for (let t = toMinutes(block.startTime); t < toMinutes(block.endTime); t += SLOT_MINUTES) {
      const slot = fromMinutes(t);
      const blocked = off.some((item) => blocksTime(item, slot));
      if (t > nowMinutes && !taken.has(slot) && !blocked) slots.add(slot);
    }
  }
  return [...slots].sort();
}

/** True when the time off covers the time (a missing window means the whole day). */
export function blocksTime(item: DoctorUnavailability, time: string): boolean {
  if (item.startTime === null || item.endTime === null) return true;
  const t = hhmm(time);
  return t >= hhmm(item.startTime) && t < hhmm(item.endTime);
}
