"use client";

import { ChevronDown, ChevronLeft, ChevronRight, Plane } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { api } from "@/lib/api";
import { usePatientLookup } from "@/lib/lookups";
import { addDays, mondayOf, shortDate, WEEK } from "@/lib/schedule";
import { blocksTime, hhmm, todayIso } from "@/lib/slots";

import type {
  Appointment,
  DoctorUnavailability,
  PageResponse,
  Schedule,
} from "@/lib/types";

type View = "day" | "week";
type Status = Appointment["status"];

/** Statuses that occupy a slot. Cancelled and no-show are left out of the agenda. */
const HOLDS_SLOT: Status[] = ["BOOKED", "CHECKED_IN", "COMPLETED", "RESCHEDULE_REQUIRED"];

const SLOT_MINUTES = 30;
const SLOT_PX = 60; // height of one 30-minute slot
const DEFAULT_START = 8 * 60;
const DEFAULT_END = 17 * 60;
const COLLAPSE_MINUTES = 90; // a gap at least this long is folded away
const COLLAPSED_PX = 36;

const TONE: Record<string, string> = {
  BOOKED: "border-teal-600 bg-teal-50 text-teal-950 hover:bg-teal-100",
  CHECKED_IN: "border-blue-600 bg-blue-50 text-blue-950 hover:bg-blue-100",
  COMPLETED: "border-emerald-500 bg-emerald-50 text-emerald-900 opacity-80 hover:bg-emerald-100",
  RESCHEDULE_REQUIRED: "border-orange-500 bg-orange-100 text-orange-950 hover:bg-orange-200",
};

const HATCH_OFF =
  "repeating-linear-gradient(45deg, rgba(249,115,22,0.16) 0 6px, rgba(249,115,22,0.04) 6px 12px)";
const HATCH_BLOCKED =
  "repeating-linear-gradient(45deg, rgba(100,116,139,0.18) 0 6px, rgba(100,116,139,0.06) 6px 12px)";

function toMin(time: string): number {
  const [h, m] = hhmm(time).split(":").map(Number);
  return h * 60 + m;
}

function clock(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

function weekdayOf(date: string) {
  return WEEK[(new Date(`${date}T12:00:00`).getDay() + 6) % 7];
}

function dayParts(date: string) {
  const d = new Date(`${date}T12:00:00`);
  return {
    weekday: d.toLocaleDateString("en-KE", { weekday: "short" }),
    day: d.getDate(),
  };
}

function rangeLabel(dates: string[]): string {
  const first = new Date(`${dates[0]}T12:00:00`);
  const last = new Date(`${dates[dates.length - 1]}T12:00:00`);
  if (dates.length === 1) {
    return first.toLocaleDateString("en-KE", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }
  const from = first.toLocaleDateString("en-KE", { day: "numeric", month: "short" });
  const to = last.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  return `${from} – ${to}`;
}

function offLabel(item: DoctorUnavailability): string {
  return item.startTime === null || item.endTime === null
    ? "Away all day"
    : `Away ${hhmm(item.startTime)}–${hhmm(item.endTime)}`;
}

/**
 * One doctor's calendar. Week view is a time grid (hours down, days across): each booking sits at
 * its real time, working hours are the white bands, time off is hatched. Day view is the same grid
 * with one wide column. On a phone the week collapses into one expandable row per day.
 * Render it with key={doctorId}. Change reloadKey to refetch after the schedule was edited.
 */
export function DoctorAgenda({
  doctorId,
  showPatientNames = false,
  canReschedule = false,
  reloadKey = 0,
}: {
  doctorId: number;
  showPatientNames?: boolean;
  /** shows the Reschedule button on a patient who needs a new time */
  canReschedule?: boolean;
  reloadKey?: number;
}) {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<string | null>(null); // null = today
  const today = todayIso();
  const current = anchor ?? today;

  const dates =
    view === "day" ? [current] : WEEK.map((_, index) => addDays(mondayOf(current), index));
  const datesKey = dates.join(",");

  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [away, setAway] = useState<DoctorUnavailability[]>([]);
  const [loaded, setLoaded] = useState<{ key: string; byDate: Record<string, Appointment[]> } | null>(
    null,
  );
  const [error, setError] = useState<unknown>(null);
  const [selected, setSelected] = useState<Appointment | null>(null);
  // the clock, read after mount so nothing time-dependent is rendered on the server
  const [now, setNow] = useState<{ date: string; minutes: number } | null>(null);

  useEffect(() => {
    const tick = () => {
      const d = new Date();
      setNow({ date: todayIso(), minutes: d.getHours() * 60 + d.getMinutes() });
    };
    const first = setTimeout(tick, 0);
    const timer = setInterval(tick, 60_000);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    api<Schedule[]>(`/api/doctors/${doctorId}/schedules`)
      .then((list) => {
        if (!cancelled) setSchedules(list);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    api<DoctorUnavailability[]>(`/api/doctors/${doctorId}/unavailability`)
      .then((list) => {
        if (!cancelled) setAway(list);
      })
      .catch(() => {
        // without time off the agenda just does not mark it
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, reloadKey]);

  useEffect(() => {
    let cancelled = false;
    const wanted = datesKey.split(",");
    // one request per day: the API filters by exact date, so paging can never cut a day short
    Promise.all(
      wanted.map((date) =>
        api<PageResponse<Appointment>>(
          `/api/appointments?doctorId=${doctorId}&date=${date}&size=100`,
        ).then((page) => [date, page.content] as const),
      ),
    )
      .then((entries) => {
        if (!cancelled) {
          setLoaded({ key: datesKey, byDate: Object.fromEntries(entries) });
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, datesKey, reloadKey]);

  const byDate = loaded?.key === datesKey ? loaded.byDate : null;

  function bookingsOn(date: string): Appointment[] {
    return (byDate?.[date] ?? [])
      .filter((a) => HOLDS_SLOT.includes(a.status))
      .sort((a, b) => hhmm(a.appointmentTime).localeCompare(hhmm(b.appointmentTime)));
  }

  const everyone = dates.flatMap(bookingsOn);
  const patients = usePatientLookup(
    everyone.map((a) => a.patientId),
    showPatientNames,
  );

  function patientName(a: Appointment): string {
    return showPatientNames
      ? (patients[a.patientId]?.fullName ?? `Patient #${a.patientId}`)
      : `Patient #${a.patientId}`;
  }

  function hoursFor(date: string): Schedule[] {
    const day = weekdayOf(date);
    return (schedules ?? [])
      .filter((s) => s.scheduleDay === day)
      .sort((a, b) => hhmm(a.startTime).localeCompare(hhmm(b.startTime)));
  }

  function awayOn(date: string): DoctorUnavailability[] {
    return away.filter((item) => item.unavailableDate === date);
  }

  // the hours the grid shows: the doctor's whole working range, widened to fit any booking
  let startMin = DEFAULT_START;
  let endMin = DEFAULT_END;
  if (schedules && schedules.length > 0) {
    startMin = Math.min(...schedules.map((s) => toMin(s.startTime)));
    endMin = Math.max(...schedules.map((s) => toMin(s.endTime)));
  }
  for (const a of everyone) {
    startMin = Math.min(startMin, toMin(a.appointmentTime));
    endMin = Math.max(endMin, toMin(a.appointmentTime) + SLOT_MINUTES);
  }
  const gridStart = Math.max(0, Math.floor(startMin / 60) * 60);
  const gridEnd = Math.min(24 * 60, Math.ceil(endMin / 60) * 60);

  // Long stretches with no working hours and no bookings (a lunch break) are squeezed into a thin
  // strip, so a busy day is not pushed down the page by empty rows.
  const covered: [number, number][] = [];
  for (const date of dates) {
    for (const block of hoursFor(date)) covered.push([toMin(block.startTime), toMin(block.endTime)]);
  }
  for (const a of everyone) covered.push([toMin(a.appointmentTime), toMin(a.appointmentTime) + SLOT_MINUTES]);
  covered.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const [from, to] of covered) {
    const last = merged[merged.length - 1];
    if (last && from <= last[1]) last[1] = Math.max(last[1], to);
    else merged.push([from, to]);
  }
  type Segment = { from: number; to: number; collapsed: boolean; offset: number; px: number };
  const segments: Segment[] = [];
  let cursor = gridStart;
  let offset = 0;
  function pushSegment(from: number, to: number, collapsed: boolean) {
    if (to <= from) return;
    const px = collapsed ? COLLAPSED_PX : ((to - from) / SLOT_MINUTES) * SLOT_PX;
    segments.push({ from, to, collapsed, offset, px });
    offset += px;
    cursor = to;
  }
  for (const [from, to] of merged) {
    const start = Math.max(from, gridStart);
    const end = Math.min(to, gridEnd);
    if (end <= start) continue;
    if (start - cursor >= COLLAPSE_MINUTES) {
      pushSegment(cursor, start, true);
    }
    pushSegment(cursor, end, false);
  }
  pushSegment(cursor, gridEnd, false);
  const gridPx = offset;
  const collapsedSegments = segments.filter((seg) => seg.collapsed);
  const hourMarks: number[] = [];
  for (let m = gridStart; m < gridEnd; m += 60) {
    if (!collapsedSegments.some((seg) => m > seg.from && m < seg.to)) hourMarks.push(m);
  }

  function y(minutes: number): number {
    for (const seg of segments) {
      if (minutes <= seg.to) {
        const inside = Math.max(0, minutes - seg.from);
        return (
          seg.offset +
          (seg.collapsed ? (inside / (seg.to - seg.from)) * seg.px : (inside / SLOT_MINUTES) * SLOT_PX)
        );
      }
    }
    return gridPx;
  }

  // totals for the summary bar
  const booked = everyone.filter((a) => a.status === "BOOKED").length;
  const checkedIn = everyone.filter((a) => a.status === "CHECKED_IN").length;
  const needsMove = everyone.filter((a) => a.status === "RESCHEDULE_REQUIRED").length;
  let freeSlots = 0;
  for (const date of dates) {
    if (date < today) continue;
    const taken = new Set(bookingsOn(date).map((a) => hhmm(a.appointmentTime)));
    const off = awayOn(date);
    for (const block of hoursFor(date)) {
      if (block.status !== "AVAILABLE") continue;
      for (let m = toMin(block.startTime); m < toMin(block.endTime); m += SLOT_MINUTES) {
        const time = clock(m);
        if (date === today && now !== null && m <= now.minutes) continue;
        if (taken.has(time) || off.some((item) => blocksTime(item, time))) continue;
        freeSlots++;
      }
    }
  }

  function step(direction: 1 | -1) {
    setAnchor(addDays(current, direction * (view === "day" ? 1 : 7)));
  }

  function openDay(date: string) {
    setAnchor(date);
    setView("day");
  }

  const loading = byDate === null || schedules === null;

  function renderColumn(date: string) {
    const list = bookingsOn(date);
    const isToday = date === today;
    return (
      <div
        key={date}
        className={`relative border-l border-slate-200 bg-slate-100/70 ${isToday ? "ring-1 ring-inset ring-teal-300" : ""}`}
        style={{ height: gridPx }}
      >
        {/* working hours are the white bands; everything else stays grey */}
        {hoursFor(date).map((block) => {
          const top = y(toMin(block.startTime));
          const height = y(toMin(block.endTime)) - top;
          const available = block.status === "AVAILABLE";
          return (
            <div
              key={block.scheduleId}
              className={available ? "absolute inset-x-0 bg-white" : "absolute inset-x-0"}
              style={{ top, height, backgroundImage: available ? undefined : HATCH_BLOCKED }}
              title={available ? undefined : `Block marked ${block.status.toLowerCase().replace("_", " ")}`}
            />
          );
        })}

        {/* hour lines */}
        {hourMarks.map((m) => (
          <div
            key={m}
            className="pointer-events-none absolute inset-x-0 border-t border-slate-200/80"
            style={{ top: y(m) }}
          />
        ))}

        {/* time off */}
        {awayOn(date).map((item) => {
          const from = item.startTime === null ? gridStart : toMin(item.startTime);
          const to = item.endTime === null ? gridEnd : toMin(item.endTime);
          const top = y(Math.max(from, gridStart));
          const height = y(Math.min(to, gridEnd)) - top;
          return (
            <div
              key={item.id}
              className="absolute inset-x-0 z-[1] overflow-hidden border-y border-orange-300/60 px-1 py-0.5 text-xs font-semibold text-orange-800"
              style={{ top, height, backgroundImage: HATCH_OFF }}
              title={`${offLabel(item)}${item.reason ? ` · ${item.reason}` : ""}`}
            >
              {offLabel(item)}
              {item.reason ? ` · ${item.reason}` : ""}
            </div>
          );
        })}

        {/* the clock */}
        {isToday && now !== null && now.minutes >= gridStart && now.minutes <= gridEnd && (
          <div
            className="pointer-events-none absolute inset-x-0 z-[5] border-t-2 border-rose-500"
            style={{ top: y(now.minutes) }}
          >
            <span className="absolute -left-1 -top-[5px] size-2 rounded-full bg-rose-500" />
          </div>
        )}

        {/* bookings sit at their real time; a slot is 30 minutes, so they never overlap */}
        {list.map((a) => {
          const top = y(toMin(a.appointmentTime)) + 2;
          const tone = TONE[a.status] ?? TONE.BOOKED;
          return (
            <button
              key={a.appointmentId}
              type="button"
              onClick={() => setSelected(a)}
              title={`${hhmm(a.appointmentTime)} · ${patientName(a)} · ${a.status.replaceAll("_", " ").toLowerCase()}`}
              className={`absolute inset-x-1.5 z-10 flex flex-col justify-center gap-0.5 overflow-hidden rounded-lg border-l-4 px-2.5 text-left shadow-sm transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-600 ${tone}`}
              style={{ top, height: SLOT_PX - 4 }}
            >
              <span className="truncate text-sm font-semibold">{patientName(a)}</span>
              <span className="truncate text-xs opacity-80">
                <span className="font-mono font-semibold tabular-nums">{hhmm(a.appointmentTime)}</span>
                {" · "}
                {a.status === "CHECKED_IN"
                  ? "Checked in"
                  : a.status === "RESCHEDULE_REQUIRED"
                    ? "Needs move"
                    : a.status === "COMPLETED"
                      ? "Completed"
                      : "Booked"}
              </span>
            </button>
          );
        })}
      </div>
    );
  }

  function renderGrid() {
    const wide = dates.length === 1;
    return (
      <div className="max-h-[calc(100vh-7rem)] min-h-[32rem] overflow-auto rounded-xl border border-slate-200 bg-white">
        <div
          className="grid"
          style={{
            gridTemplateColumns: `4rem repeat(${dates.length}, minmax(${wide ? "0" : "8.5rem"}, 1fr))`,
            minWidth: wide ? undefined : "64rem",
          }}
        >
          {/* sticky day headers */}
          <div className="sticky top-0 z-30 border-b border-slate-200 bg-white" />
          {dates.map((date) => {
            const p = dayParts(date);
            const list = bookingsOn(date);
            const flagged = list.filter((a) => a.status === "RESCHEDULE_REQUIRED").length;
            const isToday = date === today;
            const isOff = awayOn(date).length > 0;
            const working = hoursFor(date).some((b) => b.status === "AVAILABLE");
            return (
              <button
                key={`h-${date}`}
                type="button"
                disabled={wide}
                onClick={() => openDay(date)}
                aria-label={`Open ${shortDate(date)}`}
                className={`sticky top-0 z-30 flex flex-col items-center gap-0.5 border-b border-l border-slate-200 bg-white px-2 py-3 text-center transition ${wide ? "" : "hover:bg-slate-50"}`}
              >
                <span className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {p.weekday}
                </span>
                <span
                  className={`grid size-10 place-items-center rounded-full text-lg font-semibold ${isToday ? "bg-teal-700 text-white" : "text-slate-900"}`}
                >
                  {p.day}
                </span>
                <span className="flex flex-wrap items-center justify-center gap-1 text-xs">
                  {!working && !isOff ? (
                    <span className="text-slate-400">Off</span>
                  ) : (
                    <span className="font-medium text-slate-600">
                      {list.length} {list.length === 1 ? "booking" : "bookings"}
                    </span>
                  )}
                  {isOff && (
                    <span className="inline-flex items-center gap-0.5 rounded-full bg-orange-100 px-1.5 py-0.5 font-semibold text-orange-800">
                      <Plane className="size-3" aria-hidden />
                      Away
                    </span>
                  )}
                  {flagged > 0 && (
                    <span className="rounded-full bg-orange-500 px-1.5 py-0.5 font-semibold text-white">
                      {flagged} to move
                    </span>
                  )}
                </span>
              </button>
            );
          })}

          {/* hour labels */}
          <div className="relative" style={{ height: gridPx }}>
            {hourMarks.map((m) => (
              <span
                key={m}
                className="absolute right-2 -translate-y-1/2 font-mono text-xs text-slate-400"
                style={{ top: y(m) }}
              >
                {m === gridStart ? "" : clock(m)}
              </span>
            ))}
          </div>
          {dates.map((date) => renderColumn(date))}
        </div>
      </div>
    );
  }

  /** Phone layout: one expandable row per day instead of a seven-column grid. */
  function renderList() {
    return (
      <div className="space-y-2">
        {dates.map((date) => {
          const list = bookingsOn(date);
          const p = dayParts(date);
          const isToday = date === today;
          const off = awayOn(date);
          const hours = hoursFor(date).filter((b) => b.status === "AVAILABLE");
          const flagged = list.filter((a) => a.status === "RESCHEDULE_REQUIRED").length;
          return (
            <details
              key={date}
              open={isToday || dates.length === 1}
              className="group rounded-xl border border-slate-200 bg-white"
            >
              <summary className="flex cursor-pointer list-none items-center gap-3 px-3 py-3 [&::-webkit-details-marker]:hidden">
                <span
                  className={`grid size-10 shrink-0 place-items-center rounded-xl text-center leading-none ${isToday ? "bg-teal-700 text-white" : "bg-slate-100 text-slate-700"}`}
                >
                  <span>
                    <span className="block text-[10px] font-medium uppercase">{p.weekday}</span>
                    <span className="block text-base font-semibold">{p.day}</span>
                  </span>
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-slate-900">
                    {list.length} {list.length === 1 ? "booking" : "bookings"}
                    {flagged > 0 && (
                      <span className="ml-2 rounded-full bg-orange-500 px-1.5 py-0.5 text-[11px] font-semibold text-white">
                        {flagged} to move
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-xs text-slate-500">
                    {off.length > 0
                      ? off.map(offLabel).join(", ")
                      : hours.length === 0
                        ? "Not working"
                        : hours.map((b) => `${hhmm(b.startTime)}–${hhmm(b.endTime)}`).join(", ")}
                  </span>
                </span>
                <ChevronDown
                  className="size-4 text-slate-400 transition group-open:rotate-180"
                  aria-hidden
                />
              </summary>
              <div className="space-y-1.5 border-t border-slate-100 p-2">
                {list.length === 0 ? (
                  <p className="px-2 py-3 text-sm text-slate-500">No appointments</p>
                ) : (
                  list.map((a) => (
                    <button
                      key={a.appointmentId}
                      type="button"
                      onClick={() => setSelected(a)}
                      className={`flex w-full items-center gap-3 rounded-lg border-l-4 px-3 py-2 text-left text-sm ${TONE[a.status] ?? TONE.BOOKED}`}
                    >
                      <span className="font-mono text-xs font-semibold">{hhmm(a.appointmentTime)}</span>
                      <span className="min-w-0 flex-1 truncate font-medium">{patientName(a)}</span>
                      <StatusBadge status={a.status} />
                    </button>
                  ))
                )}
              </div>
            </details>
          );
        })}
      </div>
    );
  }

  return (
    <Card className="overflow-hidden border-slate-200 bg-white shadow-sm">
      <CardHeader className="gap-4 border-b border-slate-100 pb-4">
        <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div>
            <CardTitle className="text-xl tracking-tight text-slate-950">Agenda</CardTitle>
            <p className="mt-1 text-sm text-slate-500" aria-live="polite">
              {rangeLabel(dates)}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button size="icon-sm" variant="outline" aria-label="Previous" onClick={() => step(-1)}>
              <ChevronLeft aria-hidden />
            </Button>
            <Button size="icon-sm" variant="outline" aria-label="Next" onClick={() => step(1)}>
              <ChevronRight aria-hidden />
            </Button>
            <Button size="sm" variant="outline" onClick={() => setAnchor(null)}>
              Today
            </Button>
            <div
              className="ml-1 flex gap-1 rounded-lg bg-slate-100 p-1"
              role="group"
              aria-label="Agenda view"
            >
              <Button
                size="sm"
                variant={view === "day" ? "default" : "ghost"}
                aria-pressed={view === "day"}
                onClick={() => setView("day")}
              >
                Day
              </Button>
              <Button
                size="sm"
                variant={view === "week" ? "default" : "ghost"}
                aria-pressed={view === "week"}
                onClick={() => setView("week")}
              >
                Week
              </Button>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-base">
          <Stat label="Booked" value={loading ? "–" : booked} tone="bg-teal-600" />
          <Stat label="Checked in" value={loading ? "–" : checkedIn} tone="bg-blue-600" />
          <Stat label="Free slots" value={loading ? "–" : freeSlots} tone="bg-slate-300" />
          {needsMove > 0 &&
            (canReschedule ? (
              <Link
                href="/appointments?filter=needs-reschedule"
                className="inline-flex items-center gap-1.5 rounded-full bg-orange-500 px-3 py-1 text-xs font-semibold text-white hover:bg-orange-600"
              >
                {needsMove} {needsMove === 1 ? "patient needs" : "patients need"} a new time
              </Link>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-orange-100 px-3 py-1 text-xs font-semibold text-orange-800">
                {needsMove} {needsMove === 1 ? "patient needs" : "patients need"} a new time
              </span>
            ))}
        </div>
      </CardHeader>

      <CardContent className="space-y-3 p-3 sm:p-5">
        <ErrorAlert error={error} />

        {schedules !== null && schedules.length === 0 && (
          <p className="rounded-lg border border-dashed p-4 text-sm text-slate-500">
            No working hours are set for this doctor yet, so every time shows as outside hours.
          </p>
        )}

        {loading && !error ? (
          <div
            className="h-72 animate-pulse rounded-xl border border-slate-200 bg-slate-50"
            aria-busy="true"
          />
        ) : (
          <>
            <div className="hidden md:block">{renderGrid()}</div>
            <div className="md:hidden">{renderList()}</div>
          </>
        )}

        <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-500">
          <Legend swatch="border border-slate-200 bg-white" label="Working hours" />
          <Legend swatch="bg-slate-100" label="Outside hours" />
          <Legend swatch="border-l-4 border-teal-600 bg-teal-50" label="Booked" />
          <Legend swatch="border-l-4 border-blue-600 bg-blue-50" label="Checked in" />
          <Legend swatch="border-l-4 border-emerald-600 bg-emerald-50" label="Completed" />
          <Legend swatch="border-l-4 border-orange-500 bg-orange-100" label="Needs reschedule" />
          <Legend swatch="border border-orange-300" label="Time off" style={HATCH_OFF} />
        </div>
      </CardContent>

      <Dialog open={selected !== null} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="sm:max-w-md">
          {selected && (
            <>
              <DialogHeader>
                <DialogTitle>{patientName(selected)}</DialogTitle>
                <DialogDescription>
                  {shortDate(selected.appointmentDate)} at {hhmm(selected.appointmentTime)} ·
                  appointment #{selected.appointmentId}
                </DialogDescription>
              </DialogHeader>
              <div className="flex items-center gap-2 text-sm">
                <span className="text-slate-500">Status</span>
                <StatusBadge status={selected.status} />
              </div>
              {selected.rescheduledToAppointmentId !== null && (
                <p className="text-sm text-slate-600">
                  Moved to appointment #{selected.rescheduledToAppointmentId}.
                </p>
              )}
              <div className="flex flex-wrap justify-end gap-2">
                {selected.status === "RESCHEDULE_REQUIRED" && canReschedule && (
                  <Link
                    href={`/appointments/new?reschedule=${selected.appointmentId}`}
                    className={buttonVariants({ size: "sm" })}
                  >
                    Reschedule
                  </Link>
                )}
                <Link
                  href="/appointments"
                  className={buttonVariants({ size: "sm", variant: "outline" })}
                >
                  Open appointments
                </Link>
              </div>
            </>
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function Stat({ label, value, tone }: { label: string; value: number | string; tone: string }) {
  return (
    <span className="inline-flex items-center gap-2">
      <span className={`size-2.5 rounded-full ${tone}`} aria-hidden />
      <span className="text-slate-500">{label}</span>
      <span className="font-semibold tabular-nums text-slate-900">{value}</span>
    </span>
  );
}

function Legend({ swatch, label, style }: { swatch: string; label: string; style?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <span
        className={`inline-block h-3 w-4 rounded-sm ${swatch}`}
        style={style ? { backgroundImage: style } : undefined}
        aria-hidden
      />
      {label}
    </span>
  );
}
