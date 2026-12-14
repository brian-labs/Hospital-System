import { hhmm } from "./slots";
import type { Schedule, ScheduleDay, ScheduleStatus } from "./types";

/** Monday first: the order a clinic thinks of its week. */
export const WEEK: ScheduleDay[] = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
  "SUNDAY",
];

export const SCHEDULE_STATUSES: ScheduleStatus[] = ["AVAILABLE", "UNAVAILABLE", "ON_LEAVE"];

/** MONDAY -> "Monday" */
export function dayLabel(day: ScheduleDay): string {
  return day.charAt(0) + day.slice(1).toLowerCase();
}

/**
 * Same rule as the backend: two blocks on the same day overlap when each starts before
 * the other ends. Times are zero-padded HH:mm, so comparing them as text is correct.
 * The backend stays the authority; this only gives an earlier, clearer message.
 */
export function overlapsExisting(
  schedules: Schedule[],
  day: ScheduleDay,
  start: string,
  end: string,
): boolean {
  return schedules.some(
    (s) => s.scheduleDay === day && start < hhmm(s.endTime) && hhmm(s.startTime) < end,
  );
}
