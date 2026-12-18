import { describe, expect, it } from "vitest";
import {
  addDays,
  bookingsInBlock,
  dayLabel,
  dayOfDate,
  isUpcoming,
  mondayOf,
  overlapsExisting,
} from "./schedule";
import type { Appointment, AppointmentState, Schedule, ScheduleDay, ScheduleStatus } from "./types";

function block(
  day: ScheduleDay,
  start: string,
  end: string,
  status: ScheduleStatus = "AVAILABLE",
): Schedule {
  return { scheduleId: 1, doctorId: 1, scheduleDay: day, startTime: start, endTime: end, status };
}

function appointment(
  id: number,
  date: string,
  time: string,
  status: AppointmentState = "BOOKED",
): Appointment {
  return {
    appointmentId: id,
    patientId: id,
    doctorId: 1,
    appointmentDate: date,
    appointmentTime: time,
    status,
    invoiceId: null,
    invoiceStatus: null,
    rescheduledToAppointmentId: null,
    rescheduledByStaffId: null,
    rescheduledAt: null,
  };
}

describe("dayLabel", () => {
  it("turns an enum value into a readable name", () => {
    expect(dayLabel("MONDAY")).toBe("Monday");
    expect(dayLabel("SUNDAY")).toBe("Sunday");
  });
});

describe("dayOfDate", () => {
  it("reads the date as a calendar date", () => {
    expect(dayOfDate("2026-12-14")).toBe("MONDAY");
    expect(dayOfDate("2026-12-19")).toBe("SATURDAY");
    expect(dayOfDate("2026-12-20")).toBe("SUNDAY");
  });
});

describe("addDays", () => {
  it("moves across month and year boundaries", () => {
    expect(addDays("2026-12-30", 3)).toBe("2027-01-02");
    expect(addDays("2027-01-02", -3)).toBe("2026-12-30");
  });
});

describe("mondayOf", () => {
  it("returns the Monday of the same week", () => {
    expect(mondayOf("2026-12-16")).toBe("2026-12-14");
    expect(mondayOf("2026-12-14")).toBe("2026-12-14");
  });

  it("treats Sunday as the end of the week, not the start", () => {
    expect(mondayOf("2026-12-20")).toBe("2026-12-14");
  });
});

describe("overlapsExisting", () => {
  const existing = [block("MONDAY", "09:00:00", "12:00:00")];

  it("detects a block that starts inside an existing one", () => {
    expect(overlapsExisting(existing, "MONDAY", "11:00", "13:00")).toBe(true);
  });

  it("allows blocks that only touch", () => {
    expect(overlapsExisting(existing, "MONDAY", "12:00", "14:00")).toBe(false);
    expect(overlapsExisting(existing, "MONDAY", "07:00", "09:00")).toBe(false);
  });

  it("ignores other weekdays", () => {
    expect(overlapsExisting(existing, "TUESDAY", "09:00", "12:00")).toBe(false);
  });

  it("ignores blocks that are not available", () => {
    const away = [block("MONDAY", "09:00", "12:00", "ON_LEAVE")];

    expect(overlapsExisting(away, "MONDAY", "09:00", "12:00")).toBe(false);
  });
});

describe("isUpcoming", () => {
  const today = "2026-12-09";

  it("includes active appointments from today on", () => {
    expect(isUpcoming(appointment(1, today, "10:00", "BOOKED"), today)).toBe(true);
    expect(isUpcoming(appointment(2, "2026-12-14", "10:00", "CHECKED_IN"), today)).toBe(true);
    expect(isUpcoming(appointment(3, "2026-12-14", "10:00", "RESCHEDULE_REQUIRED"), today)).toBe(
      true,
    );
  });

  it("excludes finished, cancelled and past appointments", () => {
    expect(isUpcoming(appointment(4, "2026-12-14", "10:00", "COMPLETED"), today)).toBe(false);
    expect(isUpcoming(appointment(5, "2026-12-14", "10:00", "CANCELLED"), today)).toBe(false);
    expect(isUpcoming(appointment(6, "2026-12-14", "10:00", "NO_SHOW"), today)).toBe(false);
    expect(isUpcoming(appointment(7, "2026-12-08", "10:00", "BOOKED"), today)).toBe(false);
  });
});

describe("bookingsInBlock", () => {
  const monday = block("MONDAY", "09:00:00", "12:00:00");

  it("keeps only bookings on that weekday inside the block, earliest first", () => {
    const list = [
      appointment(1, "2026-12-21", "10:00:00"),
      appointment(2, "2026-12-14", "11:30:00"),
      appointment(3, "2026-12-14", "09:00:00"),
      appointment(4, "2026-12-14", "12:00:00"),
      appointment(5, "2026-12-15", "10:00:00"),
      appointment(6, "2026-12-14", "08:30:00"),
    ];

    expect(bookingsInBlock(list, monday).map((a) => a.appointmentId)).toEqual([3, 2, 1]);
  });
});
