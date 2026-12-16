import { hhmm } from "./slots";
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



export function overlapsExisting(
  schedules: Schedule[],
  day: ScheduleDay,
  start: string,
  end: string,
): boolean {
  return schedules.some(
    (s) =>
      s.scheduleDay === day &&
      s.status === "AVAILABLE" &&
      start < hhmm(s.endTime) &&
      hhmm(s.startTime) < end,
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
    (appointment.status === "BOOKED" ||
     appointment.status === "CHECKED_IN" ||
     appointment.status === "RESCHEDULE_REQUIRED")
  );
}

function pad(n: number): string {
  return String(n).padStart(2, "0");
}

export function addDays(isoDate: string, days: number): string {
  const d = new Date(`${isoDate}T12:00:00`);
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function mondayOf(isoDate: string): string {
 const jsDay = new Date(`${isoDate}T12:00:00`).getDay(); // 0 = Sunday
  return addDays(isoDate, -((jsDay + 6) % 7));
}

export function shortDate(isoDate: string): string {
  return new Date(`${isoDate}T12:00:00`).toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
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
