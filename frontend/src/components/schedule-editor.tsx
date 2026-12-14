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
import { dayLabel, overlapsExisting, SCHEDULE_STATUSES, WEEK } from "@/lib/schedule";
import { hhmm } from "@/lib/slots";
import type { Schedule, ScheduleDay, ScheduleRequest, ScheduleStatus } from "@/lib/types";

/**
 * A doctor's weekly working hours. Read-only unless canWrite is set.
 * Render it with key={doctorId} so switching doctor starts from a clean state.
 */
export function ScheduleEditor({ doctorId, canWrite }: { doctorId: number; canWrite: boolean }) {
  const [schedules, setSchedules] = useState<Schedule[] | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [busyId, setBusyId] = useState<number | null>(null);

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
    setReloadKey((key) => key + 1);

    if (added > 0) toast.success(added === 1 ? "Working hours added" : `${added} blocks added`);
    if (failed.length > 0) setAddError(failed.join(" | "));
    else setDays([]);
  }

  async function changeStatus(block: Schedule, status: ScheduleStatus) {
    if (status === block.status) return;
    setBusyId(block.scheduleId);
    try {
      await api<Schedule>(`/api/schedules/${block.scheduleId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status }),
      });
      toast.success(`Marked ${statusLabel(status).toLowerCase()}`);
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  async function remove(block: Schedule) {
    const label = `${dayLabel(block.scheduleDay)} ${hhmm(block.startTime)} - ${hhmm(block.endTime)}`;
    if (
      !window.confirm(`Remove ${label}? Appointments already booked in this block are not cancelled.`)
    ) {
      return;
    }
    setBusyId(block.scheduleId);
    try {
      await api<void>(`/api/schedules/${block.scheduleId}`, { method: "DELETE" });
      toast.success("Block removed");
      setReloadKey((key) => key + 1);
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
                    {blocks.map((block) => (
                      <div key={block.scheduleId} className="flex flex-wrap items-center gap-3">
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
                      </div>
                    ))}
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
