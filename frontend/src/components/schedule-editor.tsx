"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge, statusLabel } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { usePatientLookup } from "@/lib/lookups";
import {
  bookingsInBlock,
  dayLabel,
  isUpcoming,
  overlapsExisting,
  SCHEDULE_STATUSES,
  WEEK,
} from "@/lib/schedule";
import { hhmm, todayIso } from "@/lib/slots";
import type {
  Appointment,
  PageResponse,
  Schedule,
  ScheduleDay,
  ScheduleRequest,
  ScheduleStatus,
} from "@/lib/types";

/**
 * A doctor's weekly working hours. Read-only unless canWrite is set.
 * With showBookings, each block also lists the upcoming appointments inside it, so a
 * change to the block is made knowing who is booked. showPatientNames adds their names.
 * Render it with key={doctorId} so switching doctor starts from a clean state.
 */
export function ScheduleEditor({
  doctorId,
  canWrite,
  showBookings = false,
  showPatientNames = false,
  onChanged,
}: {
  doctorId: number;
  canWrite: boolean;
  showBookings?: boolean;
  showPatientNames?: boolean;
  onChanged?: () => void;
}) {
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);

  function changed() {
    setReloadKey((key) => key + 1);
    onChanged?.();
  }

  const [days, setDays] = useState<ScheduleDay[]>([]);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("17:00");
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Schedule[]>(`/api/doctors/${doctorId}/schedules`)
      .then((list) => {
        if (!cancelled) {
          setSchedules(list);
          setLoadError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, reloadKey]);

  // upcoming appointments of this doctor (the API has no "from date" filter, so filter here)
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  useEffect(() => {
    if (!showBookings) return;
    let cancelled = false;
    api<PageResponse<Appointment>>(`/api/appointments?doctorId=${doctorId}&size=200`)
      .then((page) => {
        const today = todayIso();
        if (!cancelled) setUpcoming(page.content.filter((a) => isUpcoming(a, today)));
      })
      .catch(() => {
        // bookings are extra information: the schedule itself still works without them
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, showBookings]);

  const patients = usePatientLookup(
    upcoming.map((a) => a.patientId),
    showBookings && showPatientNames,
  );

  function bookedWarning(block: Schedule): string | null {
    const count = bookingsInBlock(upcoming, block).length;
    if (count === 0) return null;
    return `${count} upcoming appointment${count === 1 ? " is" : "s are"} booked in this block. ${
      count === 1 ? "It stays" : "They stay"
    } booked.`;
  }

  function toggleDay(day: ScheduleDay) {
    setDays((current) =>
      current.includes(day) ? current.filter((d) => d !== day) : [...current, day],
    );
  }

  async function add(event: FormEvent) {
    event.preventDefault();
    if (adding) return;
    setAddError(null);

    if (days.length === 0) {
      setAddError("Choose at least one day.");
      return;
    }
    if (end <= start) {
      setAddError("The end time must be after the start time.");
      return;
    }
    const clashes = days.filter((day) => overlapsExisting(schedules ?? [], day, start, end));
    if (clashes.length > 0) {
      setAddError(`These hours overlap an existing block on ${clashes.map(dayLabel).join(", ")}.`);
      return;
    }

    setAdding(true);
    let added = 0;
    const failed: string[] = [];
    // one request per day, in order, so a failure names the day that caused it
    for (const day of days) {
      const body: ScheduleRequest = { scheduleDay: day, startTime: start, endTime: end };
      try {
        await api<Schedule>(`/api/doctors/${doctorId}/schedules`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        added += 1;
      } catch (e) {
        failed.push(`${dayLabel(day)}: ${errorMessage(e)}`);
      }
    }
    setAdding(false);
    changed();

    if (added > 0) toast.success(added === 1 ? "Working hours added" : `${added} blocks added`);
    if (failed.length > 0) setAddError(failed.join(" | "));
    else setDays([]);
  }

  async function changeStatus(block: Schedule, status: ScheduleStatus) {
    if (status === block.status) return;
    const warning = status === "AVAILABLE" ? null : bookedWarning(block);
    if (warning && !window.confirm(`${warning} Mark the block ${statusLabel(status).toLowerCase()} anyway?`)) {
      return;
    }
    setBusyId(block.scheduleId);
    try {
      await api<Schedule>(`/api/schedules/${block.scheduleId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      toast.success(`Marked ${statusLabel(status).toLowerCase()}`);
      changed();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(block: Schedule) {
    const label = `${dayLabel(block.scheduleDay)} ${hhmm(block.startTime)} - ${hhmm(block.endTime)}`;
    const warning = bookedWarning(block) ?? "Appointments already booked in this block are not cancelled.";
    if (!window.confirm(`Remove ${label}? ${warning}`)) {
      return;
    }
    setBusyId(block.scheduleId);
    try {
      await api<void>(`/api/schedules/${block.scheduleId}`, { method: "DELETE" });
      toast.success("Block removed");
      changed();
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Card className="bg-background">
      <CardHeader>
        <CardTitle className="text-xl">Weekly schedule</CardTitle>
        <p className="text-sm text-muted-foreground">
          Patients can be booked in half-hour slots inside available blocks.
        </p>
      </CardHeader>
      <CardContent className="space-y-6">
        <ErrorAlert error={loadError} />
        {!schedules && !loadError && <p className="text-sm text-muted-foreground">Loading...</p>}

        {schedules && (
          <ul className="divide-y rounded-lg border">
            {WEEK.map((day) => {
              const blocks = schedules
                .filter((s) => s.scheduleDay === day)
                .sort((a, b) => hhmm(a.startTime).localeCompare(hhmm(b.startTime)));
              return (
                <li key={day} className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-start">
                  <div className="w-28 shrink-0 font-medium">{dayLabel(day)}</div>
                  <div className="flex-1 space-y-2">
                    {blocks.length === 0 && (
                      <p className="text-sm text-muted-foreground">Not working</p>
                    )}
                    {blocks.map((block) => {
                      const booked = showBookings ? bookingsInBlock(upcoming, block) : [];
                      return (
                        <div key={block.scheduleId} className="space-y-1">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="font-mono text-sm">
                              {hhmm(block.startTime)} - {hhmm(block.endTime)}
                            </span>
                            {canWrite ? (
                              <Select
                                value={block.status}
                                disabled={busyId === block.scheduleId}
                                onValueChange={(value) => changeStatus(block, value as ScheduleStatus)}
                              >
                                <SelectTrigger
                                  size="sm"
                                  aria-label={`Status of ${dayLabel(day)} ${hhmm(block.startTime)}`}
                                >
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {SCHEDULE_STATUSES.map((status) => (
                                    <SelectItem key={status} value={status}>
                                      {statusLabel(status)}
                                    </SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <StatusBadge status={block.status} />
                            )}
                            {canWrite && (
                              <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label={`Remove ${dayLabel(day)} ${hhmm(block.startTime)}`}
                                disabled={busyId === block.scheduleId}
                                onClick={() => remove(block)}
                              >
                                <Trash2 aria-hidden />
                              </Button>
                            )}
                            {showBookings && (
                              <span
                                className={
                                  booked.length > 0
                                    ? "text-sm font-medium text-teal-700"
                                    : "text-sm text-muted-foreground"
                                }
                              >
                                {booked.length > 0 ? `${booked.length} booked` : "No bookings"}
                              </span>
                            )}
                          </div>
                          {booked.length > 0 && (
                            <ul className="space-y-0.5 pl-1 text-xs text-muted-foreground">
                              {booked.slice(0, 4).map((a) => {
                                const name = patients[a.patientId]?.fullName;
                                return (
                                  <li key={a.appointmentId}>
                                    {bookingDate(a.appointmentDate)} · {hhmm(a.appointmentTime)}
                                    {name ? ` · ${name}` : ""}
                                  </li>
                                );
                              })}
                              {booked.length > 4 && <li>+ {booked.length - 4} more</li>}
                            </ul>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {canWrite && (
          <form onSubmit={add} className="space-y-4 border-t pt-5">
            <h3 className="font-medium">Add working hours</h3>

            <div className="space-y-1.5">
              <Label id="block-days-label">Days</Label>
              <div
                role="group"
                aria-labelledby="block-days-label"
                className="flex flex-wrap items-center gap-2"
              >
                {WEEK.map((day) => (
                  <Button
                    key={day}
                    type="button"
                    size="sm"
                    variant={days.includes(day) ? "default" : "outline"}
                    aria-pressed={days.includes(day)}
                    aria-label={dayLabel(day)}
                    onClick={() => toggleDay(day)}
                  >
                    {dayLabel(day).slice(0, 3)}
                  </Button>
                ))}
                <Button type="button" size="sm" variant="ghost" onClick={() => setDays(WEEK.slice(0, 5))}>
                  Mon - Fri
                </Button>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="block-start">From</Label>
                <Input
                  id="block-start"
                  type="time"
                  required
                  value={start}
                  onChange={(e) => setStart(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="block-end">To</Label>
                <Input
                  id="block-end"
                  type="time"
                  required
                  value={end}
                  onChange={(e) => setEnd(e.target.value)}
                />
              </div>
            </div>

            {addError && (
              <div
                role="alert"
                className="rounded-md border border-destructive/50 px-3 py-2 text-sm text-destructive"
              >
                {addError}
              </div>
            )}

            <Button type="submit" disabled={adding}>
              {adding ? "Adding..." : "Add working hours"}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  );
}

/** "2026-12-14" -> "Mon 14 Dec" */
function bookingDate(isoDate: string): string {
  return new Date(`${isoDate}T00:00:00`).toLocaleDateString("en-KE", {
    weekday: "short",
    day: "numeric",
    month: "short",
  });
}
