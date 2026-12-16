"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { api } from "@/lib/api";
import { usePatientLookup } from "@/lib/lookups";
import { addDays, mondayOf, shortDate, WEEK } from "@/lib/schedule";
import { hhmm, todayIso } from "@/lib/slots";
import type { Appointment, DoctorUnavailability, PageResponse, Schedule } from "@/lib/types";

type View = "day" | "week";

// cancelled and no-show appointments no longer hold a slot, so the agenda leaves them out
const HOLDS_SLOT: Appointment["status"][] = [
  "BOOKED",
  "CHECKED_IN",
  "COMPLETED",
  "RESCHEDULE_REQUIRED",
];

/**
 * One doctor's agenda for a day or for a week: the working hours and any time off of each day,
 * and who is booked, or "No appointments". Render it with key={doctorId} so switching doctor
 * starts clean. Change reloadKey to fetch again (for example after the schedule was edited).
 */
export function DoctorAgenda({
  doctorId,
  showPatientNames = false,
  reloadKey = 0,
}: {
  doctorId: number;
  showPatientNames?: boolean;
  reloadKey?: number;
}) {
  const [view, setView] = useState<View>("day");
  // null means "today"; the date is only read in the browser, after the session is known
  const [anchor, setAnchor] = useState<string | null>(null);
  const current = anchor ?? todayIso();

  const dates =
    view === "day" ? [current] : WEEK.map((_, index) => addDays(mondayOf(current), index));
  const datesKey = dates.join(",");

  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [away, setAway] = useState<DoctorUnavailability[]>([]);
  const [loaded, setLoaded] = useState<{
    key: string;
    byDate: Record<string, Appointment[]>;
  } | null>(null);
  const [error, setError] = useState<unknown>(null);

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
    // one request per day: the API filters by exact date, so nothing is cut off by paging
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
  const everyone = Object.values(byDate ?? {}).flat();
  const patients = usePatientLookup(
    everyone.map((a) => a.patientId),
    showPatientNames,
  );

  function step(direction: 1 | -1) {
    setAnchor(addDays(current, direction * (view === "day" ? 1 : 7)));
  }

  const title =
    view === "day"
      ? shortDate(current)
      : `Week of ${shortDate(dates[0])} to ${shortDate(dates[6])}`;
  const today = todayIso();

  function hoursFor(date: string): Schedule[] {
    const day = WEEK[(new Date(`${date}T12:00:00`).getDay() + 6) % 7];
    return (schedules ?? [])
      .filter((s) => s.scheduleDay === day)
      .sort((a, b) => hhmm(a.startTime).localeCompare(hhmm(b.startTime)));
  }

  function renderDay(date: string) {
    const hours = hoursFor(date);
    const off = away.filter((item) => item.unavailableDate === date);
    const list = (byDate?.[date] ?? [])
      .filter((a) => HOLDS_SLOT.includes(a.status))
      .sort((a, b) => hhmm(a.appointmentTime).localeCompare(hhmm(b.appointmentTime)));
    return (
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
          {schedules && hours.length === 0 && (
            <span className="text-muted-foreground">Not working</span>
          )}
          {off.map((item) => (
            <span
              key={item.id}
              className="rounded-full bg-orange-50 px-2.5 py-0.5 text-[0.8125rem] font-medium text-orange-800 ring-1 ring-inset ring-orange-600/30"
            >
              Away{" "}
              {item.startTime === null || item.endTime === null
                ? "all day"
                : `${hhmm(item.startTime)} - ${hhmm(item.endTime)}`}
              {item.reason ? ` · ${item.reason}` : ""}
            </span>
          ))}
          {hours.map((block) => (
            <span key={block.scheduleId} className="flex items-center gap-2">
              <span className="font-mono">
                {hhmm(block.startTime)} - {hhmm(block.endTime)}
              </span>
              <StatusBadge status={block.status} />
            </span>
          ))}
        </div>
        {byDate === null ? (
          <p className="text-sm text-muted-foreground">Loading...</p>
        ) : list.length === 0 ? (
          <p className="text-sm text-muted-foreground">No appointments</p>
        ) : (
          <ul className="divide-y rounded-md border">
            {list.map((a) => (
              <li
                key={a.appointmentId}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-mono">{hhmm(a.appointmentTime)}</span>
                  {"  "}
                  <span className="font-medium">
                    {showPatientNames
                      ? (patients[a.patientId]?.fullName ?? `Patient #${a.patientId}`)
                      : `Patient #${a.patientId}`}
                  </span>
                </span>
                <StatusBadge status={a.status} />
              </li>
            ))}
          </ul>
        )}
      </div>
    );
  }

  return (
    <Card className="bg-background">
      <CardHeader className="gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-xl">Agenda</CardTitle>
          <div className="flex gap-2" role="group" aria-label="Agenda view">
            <Button
              size="sm"
              variant={view === "day" ? "default" : "outline"}
              aria-pressed={view === "day"}
              onClick={() => setView("day")}
            >
              Day
            </Button>
            <Button
              size="sm"
              variant={view === "week" ? "default" : "outline"}
              aria-pressed={view === "week"}
              onClick={() => setView("week")}
            >
              Week
            </Button>
          </div>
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
          <span className="font-medium" aria-live="polite">
            {title}
          </span>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <ErrorAlert error={error} />
        {view === "day" ? (
          renderDay(current)
        ) : (
          <ul className="divide-y rounded-lg border">
            {dates.map((date) => (
              <li key={date} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start">
                <div className="w-28 shrink-0 font-medium">
                  {shortDate(date)}
                  {date === today && (
                    <span className="ml-2 text-xs font-normal text-teal-700">Today</span>
                  )}
                </div>
                <div className="flex-1">{renderDay(date)}</div>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
