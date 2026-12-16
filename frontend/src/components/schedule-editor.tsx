"use client";

import { CalendarClock, Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge, statusLabel } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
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
 * With showBookings, each block shows how many upcoming appointments fall inside it; click the
 * count to see exactly who (grouped by date) before changing the block. showPatientNames adds
 * their names.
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
  const [viewing, setViewing] = useState<Schedule | null>(null);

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
    const count = bookingsInBlock(upcoming, block).filter((a) => a.status === "BOOKED").length;
    if (count === 0) return null;
    return `${count} upcoming appointment${count === 1 ? " is" : "s are"} booked in this block. ${
      count === 1 ? "It" : "They"
    } will be marked "Needs reschedule" so reception can give ${
      count === 1 ? "the patient" : "the patients"
    } a new time.`;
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
    const warning =
      (bookedWarning(block) ?? "") +
      " The block stays in the list as Unavailable; switch it back to Available to use it again.";
    if (!window.confirm(`Remove ${label}? ${warning}`)) {
      return;
    }
    setBusyId(block.scheduleId);
    try {
      await api<void>(`/api/schedules/${block.scheduleId}`, { method: "DELETE" });
      toast.success("Block marked unavailable");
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
          <div className="flex flex-wrap gap-x-6 gap-y-1 text-sm text-muted-foreground">
            <span>
              <strong className="text-foreground">
                {WEEK.filter((d) => schedules.some((x) => x.scheduleDay === d)).length}
              </strong>{" "}
              working days
            </span>
            <span>
              <strong className="text-foreground">{schedules.length}</strong> blocks
            </span>
            {showBookings && (
              <span>
                <strong className="text-foreground">{upcoming.length}</strong> upcoming bookings
              </span>
            )}
          </div>
        )}

        {schedules && (
          <ul className="divide-y overflow-hidden rounded-xl border">
            {WEEK.map((day) => {
              const blocks = schedules
                .filter((s) => s.scheduleDay === day)
                .sort((a, b) => hhmm(a.startTime).localeCompare(hhmm(b.startTime)));
              return (
                <li
                  key={day}
                  className={`flex flex-col gap-3 px-4 py-3.5 sm:flex-row sm:items-start ${
                    blocks.length === 0 ? "bg-muted/30" : ""
                  }`}
                >
                  <div className="w-28 shrink-0 pt-1.5">
                    <p className="font-semibold">{dayLabel(day)}</p>
                    {blocks.length === 0 && (
                      <p className="text-xs text-muted-foreground">Not working</p>
                    )}
                  </div>
                  <div className="flex-1 space-y-2">
                    {blocks.map((block) => {
                      const inBlock = showBookings ? bookingsInBlock(upcoming, block) : [];
                      const flagged = inBlock.filter((a) => a.status === "RESCHEDULE_REQUIRED");
                      const available = block.status === "AVAILABLE";
                      return (
                        <div
                          key={block.scheduleId}
                          className={`flex flex-wrap items-center gap-x-4 gap-y-2 rounded-lg border px-3 py-2 ${
                            available ? "bg-background" : "bg-muted/40"
                          }`}
                        >
                          <span
                            className={`w-32 font-mono text-sm font-medium ${
                              available ? "" : "text-muted-foreground"
                            }`}
                          >
                            {hhmm(block.startTime)} – {hhmm(block.endTime)}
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

                          <div className="ml-auto flex items-center gap-2">
                            {showBookings && flagged.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setViewing(block)}
                                className="rounded-full bg-orange-500 px-2.5 py-1 text-xs font-semibold text-white hover:bg-orange-600"
                              >
                                {flagged.length} to move
                              </button>
                            )}
                            {showBookings &&
                              (inBlock.length > 0 ? (
                                <button
                                  type="button"
                                  onClick={() => setViewing(block)}
                                  className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-1 text-xs font-semibold text-teal-800 hover:bg-teal-100"
                                  aria-label={`View ${inBlock.length} bookings on ${dayLabel(day)} ${hhmm(block.startTime)}`}
                                >
                                  <CalendarClock className="size-3.5" aria-hidden />
                                  {inBlock.length} booked
                                </button>
                              ) : (
                                <span className="text-xs text-muted-foreground">No bookings</span>
                              ))}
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
                          </div>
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
      <Dialog open={viewing !== null} onOpenChange={(open) => !open && setViewing(null)}>
        <DialogContent className="sm:max-w-lg">
          {viewing && (
            <BlockBookings
              block={viewing}
              bookings={bookingsInBlock(upcoming, viewing)}
              nameOf={(a) =>
                showPatientNames
                  ? (patients[a.patientId]?.fullName ?? `Patient #${a.patientId}`)
                  : `Patient #${a.patientId}`
              }
            />
          )}
        </DialogContent>
      </Dialog>
    </Card>
  );
}

/** Everyone booked in one weekly block, grouped by date. */
function BlockBookings({
  block,
  bookings,
  nameOf,
}: {
  block: Schedule;
  bookings: Appointment[];
  nameOf: (appointment: Appointment) => string;
}) {
  const byDate = new Map<string, Appointment[]>();
  for (const a of bookings) byDate.set(a.appointmentDate, [...(byDate.get(a.appointmentDate) ?? []), a]);
  return (
    <>
      <DialogHeader>
        <DialogTitle>
          {dayLabel(block.scheduleDay)} {hhmm(block.startTime)} – {hhmm(block.endTime)}
        </DialogTitle>
        <DialogDescription>
          {bookings.length} upcoming {bookings.length === 1 ? "booking" : "bookings"} in this block.
        </DialogDescription>
      </DialogHeader>
      <div className="max-h-[60vh] space-y-4 overflow-y-auto pr-1">
        {[...byDate.entries()].map(([date, items]) => (
          <section key={date}>
            <h4 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
              {bookingDate(date)}
            </h4>
            <ul className="divide-y rounded-lg border">
              {items.map((a) => (
                <li
                  key={a.appointmentId}
                  className="flex items-center justify-between gap-3 px-3 py-2 text-sm"
                >
                  <span className="min-w-0">
                    <span className="mr-3 font-mono text-xs font-semibold">{hhmm(a.appointmentTime)}</span>
                    <span className="truncate font-medium">{nameOf(a)}</span>
                  </span>
                  <StatusBadge status={a.status} />
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </>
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
