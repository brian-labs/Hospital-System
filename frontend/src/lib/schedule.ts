import { hhmm } from "./slots";
import type { Schedule, ScheduleDay, ScheduleStatus } from "./types";
import type { Appointment, Schedule, ScheduleDay, ScheduleStatus } from "./types";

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

/** "2026-12-14" -> MONDAY (the date is read as a calendar date, not shifted by time zone). */
export function dayOfDate(isoDate: string): ScheduleDay {
  const jsDay = new Date(`${isoDate}T00:00:00`).getDay(); // 0 = Sunday
  return WEEK[(jsDay + 6) % 7];
}

/** Booked or checked-in appointments from today on: the ones a schedule change could affect. */
export function isUpcoming(appointment: Appointment, today: string): boolean {
  return (
    appointment.appointmentDate >= today &&
    (appointment.status === "BOOKED" || appointment.status === "CHECKED_IN")
  );
}

/** The appointments that fall inside one weekly block, earliest first. */
export function bookingsInBlock(appointments: Appointment[], block: Schedule): Appointment[] {
  return appointments
    .filter(
      (a) =>
        dayOfDate(a.appointmentDate) === block.scheduleDay &&
        hhmm(a.appointmentTime) >= hhmm(block.startTime) &&
        hhmm(a.appointmentTime) < hhmm(block.endTime),
    )
    .sort((a, b) =>
      `${a.appointmentDate} ${a.appointmentTime}`.localeCompare(
        `${b.appointmentDate} ${b.appointmentTime}`,
      ),
    );
}
