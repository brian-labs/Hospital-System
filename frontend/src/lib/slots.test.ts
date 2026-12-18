import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { blocksTime, freeSlots, hhmm } from "./slots";
import type { DoctorUnavailability, Schedule, ScheduleDay, ScheduleStatus } from "./types";

// "Now" is Wednesday 9 December 2026, 08:00 (local time, as the app reads it).
const MONDAY = "2026-12-14";
const TODAY = "2026-12-09";

function block(
  day: ScheduleDay,
  start: string,
  end: string,
  status: ScheduleStatus = "AVAILABLE",
): Schedule {
  return { scheduleId: 1, doctorId: 1, scheduleDay: day, startTime: start, endTime: end, status };
}

function timeOff(
  date: string,
  startTime: string | null = null,
  endTime: string | null = null,
): DoctorUnavailability {
  return { id: 1, doctorId: 1, unavailableDate: date, startTime, endTime, reason: null };
}

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-09T08:00:00"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("hhmm", () => {
  it("drops the seconds the API sends", () => {
    expect(hhmm("09:00:00")).toBe("09:00");
    expect(hhmm("14:30")).toBe("14:30");
  });
});

describe("blocksTime", () => {
  it("treats time off with no window as the whole day", () => {
    expect(blocksTime(timeOff(MONDAY), "09:00")).toBe(true);
    expect(blocksTime(timeOff(MONDAY), "16:30")).toBe(true);
  });

  it("covers the start of a window but not its end", () => {
    const item = timeOff(MONDAY, "09:30:00", "10:30:00");

    expect(blocksTime(item, "09:00")).toBe(false);
    expect(blocksTime(item, "09:30")).toBe(true);
    expect(blocksTime(item, "10:00")).toBe(true);
    expect(blocksTime(item, "10:30")).toBe(false);
  });
});

describe("freeSlots", () => {
  const monday = [block("MONDAY", "09:00:00", "10:30:00")];

  it("offers half-hour slots inside an available block", () => {
    expect(freeSlots(monday, MONDAY, [])).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("leaves out slots that are already taken", () => {
    expect(freeSlots(monday, MONDAY, ["09:30:00"])).toEqual(["09:00", "10:00"]);
  });

  it("returns nothing for a weekday without a block", () => {
    expect(freeSlots(monday, "2026-12-15", [])).toEqual([]);
  });

  it("ignores blocks that are not available", () => {
    expect(freeSlots([block("MONDAY", "09:00", "12:00", "UNAVAILABLE")], MONDAY, [])).toEqual([]);
    expect(freeSlots([block("MONDAY", "09:00", "12:00", "ON_LEAVE")], MONDAY, [])).toEqual([]);
  });

  it("sorts slots from several blocks", () => {
    const split = [block("MONDAY", "14:00", "15:00"), block("MONDAY", "09:00", "10:00")];

    expect(freeSlots(split, MONDAY, [])).toEqual(["09:00", "09:30", "14:00", "14:30"]);
  });

  it("offers nothing on a past date", () => {
    expect(freeSlots([block("TUESDAY", "09:00", "12:00")], "2026-12-08", [])).toEqual([]);
  });

  it("offers only later times today", () => {
    const today = [block("WEDNESDAY", "07:00", "10:00")];

    expect(freeSlots(today, TODAY, [])).toEqual(["08:30", "09:00", "09:30"]);
  });

  it("offers nothing on a day of whole-day time off", () => {
    expect(freeSlots(monday, MONDAY, [], [timeOff(MONDAY)])).toEqual([]);
  });

  it("removes only the slots covered by partial time off", () => {
    const off = [timeOff(MONDAY, "09:30", "10:00")];

    expect(freeSlots(monday, MONDAY, [], off)).toEqual(["09:00", "10:00"]);
  });

  it("ignores time off on other dates", () => {
    expect(freeSlots(monday, MONDAY, [], [timeOff("2026-12-21")])).toEqual([
      "09:00",
      "09:30",
      "10:00",
    ]);
  });
});
