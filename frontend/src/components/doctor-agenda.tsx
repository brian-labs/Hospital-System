"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";

import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

import { api } from "@/lib/api";
import { usePatientLookup } from "@/lib/lookups";
import { addDays, mondayOf, shortDate, WEEK } from "@/lib/schedule";
import { hhmm, todayIso } from "@/lib/slots";

import type {
  Appointment,
  DoctorUnavailability,
  PageResponse,
  Schedule,
} from "@/lib/types";

type View = "day" | "week";

const HOLDS_SLOT: Appointment["status"][] = [
  "BOOKED",
  "CHECKED_IN",
  "COMPLETED",
  "RESCHEDULE_REQUIRED",
];

export function DoctorAgenda({
  doctorId,
  showPatientNames = false,
  reloadKey = 0,
}: {
  doctorId: number;
  showPatientNames?: boolean;
  reloadKey?: number;
}) {
  const [view, setView] = useState<View>("week");
  const [anchor, setAnchor] = useState<string | null>(null);

  const current = anchor ?? todayIso();

  const dates =
    view === "day"
      ? [current]
      : WEEK.map((_, index) => addDays(mondayOf(current), index));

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
        // The agenda remains usable if time-off information is unavailable.
      });

    return () => {
      cancelled = true;
    };
  }, [doctorId, reloadKey]);

  useEffect(() => {
    let cancelled = false;

    const wanted = datesKey.split(",");

    Promise.all(
      wanted.map((date) =>
        api<PageResponse<Appointment>>(
          `/api/appointments?doctorId=${doctorId}&date=${date}&size=100`,
        ).then((page) => [date, page.content] as const),
      ),
    )
      .then((entries) => {
        if (!cancelled) {
          setLoaded({
            key: datesKey,
            byDate: Object.fromEntries(entries),
          });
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

  function changeView(nextView: View) {
    setView(nextView);
  }

  const title =
    view === "day"
      ? shortDate(current)
      : `Week of ${shortDate(dates[0])} to ${shortDate(dates[6])}`;

  const today = todayIso();

  function hoursFor(date: string): Schedule[] {
    const day = WEEK[(new Date(`${date}T12:00:00`).getDay() + 6) % 7];

    return (schedules ?? [])
      .filter((schedule) => schedule.scheduleDay === day)
      .sort((a, b) =>
        hhmm(a.startTime).localeCompare(hhmm(b.startTime)),
      );
  }

  function renderDay(date: string) {
    const hours = hoursFor(date);

    const off = away.filter(
      (item) => item.unavailableDate === date,
    );

    const list = (byDate?.[date] ?? [])
      .filter((appointment) => HOLDS_SLOT.includes(appointment.status))
      .sort((a, b) =>
        hhmm(a.appointmentTime).localeCompare(
          hhmm(b.appointmentTime),
        ),
      );

    return (
      <div className="space-y-3">
        {schedules && (
          <div className="flex flex-wrap gap-2">
            {hours.length === 0 && (
              <span className="rounded-md bg-muted px-2.5 py-1 text-xs text-muted-foreground">
                Not working
              </span>
            )}

            {hours.map((block) => (
              <div
                key={block.scheduleId}
                className="flex flex-wrap items-center gap-2 rounded-md border bg-muted/30 px-3 py-2"
              >
                <span className="font-mono text-xs font-medium">
                  {hhmm(block.startTime)} – {hhmm(block.endTime)}
                </span>
                <StatusBadge status={block.status} />
              </div>
            ))}
          </div>
        )}

        {off.map((item) => (
          <div
            key={item.id}
            className="rounded-md border border-orange-300/60 bg-orange-50 px-3 py-2 text-sm text-orange-900 dark:border-orange-900 dark:bg-orange-950/30 dark:text-orange-200"
          >
            <span className="font-semibold">Time off</span>
            <span className="ml-2">
              {item.startTime === null || item.endTime === null
                ? "All day"
                : `${hhmm(item.startTime)} – ${hhmm(item.endTime)}`}
            </span>
            {item.reason && (
              <span className="ml-2 opacity-80">
                · {item.reason}
              </span>
            )}
          </div>
        ))}

        {byDate === null ? (
          <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            Loading appointments...
          </div>
        ) : list.length === 0 ? (
          <div className="rounded-md border border-dashed p-4 text-sm text-muted-foreground">
            No appointments scheduled for this day.
          </div>
        ) : (
          <div className="space-y-2">
            {list.map((appointment) => {
              const isReschedule =
                appointment.status === "RESCHEDULE_REQUIRED";

              const patientName = patients[appointment.patientId]?.fullName;

              return (
                <div
                  key={appointment.appointmentId}
                  className={`flex flex-col gap-3 rounded-lg border p-3 sm:flex-row sm:items-center sm:justify-between ${
                    isReschedule
                      ? "border-orange-300 bg-orange-50/70 dark:border-orange-900 dark:bg-orange-950/20"
                      : "bg-card"
                  }`}
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <div className="shrink-0 rounded-md bg-muted px-2.5 py-2 text-center">
                      <span className="font-mono text-sm font-semibold">
                        {hhmm(appointment.appointmentTime)}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium">
                        {showPatientNames
                          ? patientName ?? `Patient #${appointment.patientId}`
                          : `Patient #${appointment.patientId}`}
                      </p>

                      <p className="mt-1 text-xs text-muted-foreground">
                        Appointment #{appointment.appointmentId}
                      </p>

                      {isReschedule && (
                        <p className="mt-1 text-xs font-medium text-orange-800 dark:text-orange-300">
                          Requires rescheduling
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="shrink-0">
                    <StatusBadge status={appointment.status} />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <Card className="bg-background">
      <CardHeader className="gap-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <CardTitle className="text-xl">Agenda</CardTitle>
            <p className="mt-1 text-sm text-muted-foreground">
              Doctor appointments and availability.
            </p>
          </div>

          <div
            className="flex gap-1 rounded-lg border bg-muted/40 p-1"
            role="group"
            aria-label="Agenda view"
          >
            <Button
              size="sm"
              variant={view === "day" ? "default" : "ghost"}
              aria-pressed={view === "day"}
              onClick={() => changeView("day")}
            >
              Day
            </Button>

            <Button
              size="sm"
              variant={view === "week" ? "default" : "ghost"}
              aria-pressed={view === "week"}
              onClick={() => changeView("week")}
            >
              Week
            </Button>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Previous period"
            onClick={() => step(-1)}
          >
            <ChevronLeft aria-hidden />
          </Button>

          <Button
            size="icon-sm"
            variant="outline"
            aria-label="Next period"
            onClick={() => step(1)}
          >
            <ChevronRight aria-hidden />
          </Button>

          <Button
            size="sm"
            variant="outline"
            onClick={() => setAnchor(null)}
          >
            Today
          </Button>

          <span className="ml-1 text-sm font-semibold" aria-live="polite">
            {title}
          </span>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        <ErrorAlert error={error} />

        {view === "day" ? (
          <div className="rounded-lg border p-4">
            {renderDay(current)}
          </div>
        ) : (
          <div className="space-y-3">
            {dates.map((date) => {
              const isToday = date === today;

              return (
                <section
                  key={date}
                  className={`rounded-lg border p-3 sm:p-4 ${
                    isToday
                      ? "border-primary/40 bg-primary/[0.025]"
                      : "bg-card"
                  }`}
                >
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <h3 className="font-semibold">
                        {shortDate(date)}
                      </h3>

                      {isToday && (
                        <span className="rounded-full bg-primary/10 px-2 py-0.5 text-xs font-medium text-primary">
                          Today
                        </span>
                      )}
                    </div>

                    <span className="text-xs text-muted-foreground">
                      {(byDate?.[date] ?? []).filter((a) =>
                        HOLDS_SLOT.includes(a.status),
                      ).length}{" "}
                      appointments
                    </span>
                  </div>

                  {renderDay(date)}
                </section>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
