"use client";

import { Trash2 } from "lucide-react";
import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { addDays, shortDate } from "@/lib/schedule";
import { blocksTime, hhmm, todayIso } from "@/lib/slots";
import type {
  Appointment,
  CreateUnavailabilityRequest,
  DoctorUnavailability,
  PageResponse,
} from "@/lib/types";

const MAX_DAYS = 31;

/** Every date from..to inclusive, or an empty list when the range is not valid. */
function datesBetween(from: string, to: string): string[] {
  if (from === "" || to === "" || to < from) return [];
  const dates: string[] = [];
  for (let d = from; d <= to && dates.length <= MAX_DAYS; d = addDays(d, 1)) dates.push(d);
  return dates;
}

function describe(item: DoctorUnavailability): string {
  return item.startTime === null || item.endTime === null
    ? "All day"
    : `${hhmm(item.startTime)} - ${hhmm(item.endTime)}`;
}

/**
 * Days or hours a doctor is away (leave, a conference, an emergency). Patients already booked
 * in that time are marked "Needs reschedule" by the backend, and new bookings are refused.
 * Render it with key={doctorId}. Nothing can be changed here unless canWrite is set.
 */
export function UnavailabilityPanel({
  doctorId,
  canWrite,
  showBookings = false,
  onChanged,
}: {
  doctorId: number;
  canWrite: boolean;
  showBookings?: boolean;
  /** called after a change, so a view beside it can reload */
  onChanged?: () => void;
}) {
  const [items, setItems] = useState<DoctorUnavailability[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // booked appointments, only used to tell the admin how many patients a change affects
  const [appointments, setAppointments] = useState<Appointment[]>([]);

  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [wholeDay, setWholeDay] = useState(true);
  const [start, setStart] = useState("09:00");
  const [end, setEnd] = useState("12:00");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    api<DoctorUnavailability[]>(`/api/doctors/${doctorId}/unavailability`)
      .then((list) => {
        if (!cancelled) {
          setItems(list);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, reloadKey]);

  useEffect(() => {
    if (!showBookings) return;
    let cancelled = false;
    // the 200 earliest appointments of this doctor: plenty for a preview
    api<PageResponse<Appointment>>(`/api/appointments?doctorId=${doctorId}&size=200`)
      .then((page) => {
        if (!cancelled) setAppointments(page.content);
      })
      .catch(() => {
        // the preview is optional
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, showBookings, reloadKey]);

  const today = todayIso();
  const upcoming = (items ?? []).filter((i) => i.unavailableDate >= today);

  const effectiveTo = to === "" ? from : to;
  const dates = datesBetween(from, effectiveTo);
  const tooLong = dates.length > MAX_DAYS;
  const badWindow = !wholeDay && (start === "" || end === "" || end <= start);
  const canSubmit =
    from !== "" && from >= today && effectiveTo >= from && !tooLong && !badWindow && !busy;

  // the booked patients this would affect, by the same rule as the backend
  const affected = appointments.filter(
    (a) =>
      a.status === "BOOKED" &&
      dates.includes(a.appointmentDate) &&
      (wholeDay ||
        blocksTime(
          {
            id: 0,
            doctorId,
            unavailableDate: a.appointmentDate,
            startTime: start,
            endTime: end,
            reason: null,
          },
          a.appointmentTime,
        )),
  ).length;

  async function add(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setFormError(null);
    let added = 0;
    try {
      for (const date of dates) {
        const body: CreateUnavailabilityRequest = {
          unavailableDate: date,
          startTime: wholeDay ? null : start,
          endTime: wholeDay ? null : end,
          reason: reason.trim() === "" ? null : reason.trim(),
        };
        await api<DoctorUnavailability>(`/api/doctors/${doctorId}/unavailability`, {
          method: "POST",
          body: JSON.stringify(body),
        });
        added++;
      }
      toast.success(added === 1 ? "Time off added" : `Time off added for ${added} days`);
      setFrom("");
      setTo("");
      setReason("");
    } catch (e) {
      setFormError(e);
      if (added > 0) toast.error(`Added ${added} of ${dates.length} days, then it stopped`);
    } finally {
      setBusy(false);
      if (added > 0) {
        setReloadKey((key) => key + 1);
        onChanged?.();
      }
    }
  }

  async function remove(item: DoctorUnavailability) {
    if (
      !window.confirm(
        `Remove the time off on ${shortDate(item.unavailableDate)}? Patients already marked "Needs reschedule" stay that way until they are rescheduled or cancelled.`,
      )
    ) {
      return;
    }
    try {
      await api<void>(`/api/doctor-unavailability/${item.id}`, { method: "DELETE" });
      toast.success("Time off removed");
      setReloadKey((key) => key + 1);
      onChanged?.();
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  return (
    <Card className="bg-background">
      <CardHeader>
        <CardTitle className="text-xl">Time off</CardTitle>
        <p className="text-sm text-muted-foreground">
          Days or hours the doctor is away. Booked patients in that time are marked &quot;Needs
          reschedule&quot;, and no new bookings are accepted.
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        <ErrorAlert error={error} />

        {canWrite && (
          <form onSubmit={add} className="space-y-3 rounded-md border bg-muted/40 p-4">
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="off-from">From</Label>
                <Input
                  id="off-from"
                  type="date"
                  className="w-auto"
                  min={today}
                  value={from}
                  onChange={(e) => setFrom(e.target.value)}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="off-to">To (optional)</Label>
                <Input
                  id="off-to"
                  type="date"
                  className="w-auto"
                  min={from || today}
                  value={to}
                  onChange={(e) => setTo(e.target.value)}
                />
              </div>
              <label className="flex items-center gap-2 pb-2 text-sm">
                <input
                  type="checkbox"
                  checked={wholeDay}
                  onChange={(e) => setWholeDay(e.target.checked)}
                />
                Whole day
              </label>
              {!wholeDay && (
                <>
                  <div className="space-y-1.5">
                    <Label htmlFor="off-start">From time</Label>
                    <Input
                      id="off-start"
                      type="time"
                      className="w-auto"
                      value={start}
                      onChange={(e) => setStart(e.target.value)}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="off-end">Until</Label>
                    <Input
                      id="off-end"
                      type="time"
                      className="w-auto"
                      value={end}
                      onChange={(e) => setEnd(e.target.value)}
                    />
                  </div>
                </>
              )}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="off-reason">Reason (optional)</Label>
              <Input
                id="off-reason"
                maxLength={255}
                placeholder="Leave, conference, emergency..."
                value={reason}
                onChange={(e) => setReason(e.target.value)}
              />
            </div>

            {from !== "" && from < today && (
              <p className="text-sm text-destructive">That date has already passed.</p>
            )}
            {tooLong && (
              <p className="text-sm text-destructive">Pick at most {MAX_DAYS} days at a time.</p>
            )}
            {badWindow && (
              <p className="text-sm text-destructive">The end time must be after the start time.</p>
            )}
            {canSubmit && showBookings && (
              <p className="text-sm text-muted-foreground" aria-live="polite">
                {dates.length === 1 ? "1 day" : `${dates.length} days`}.{" "}
                {affected === 0
                  ? "No booked patients are affected."
                  : `${affected} booked ${
                      affected === 1 ? "patient" : "patients"
                    } will be marked "Needs reschedule".`}
              </p>
            )}
            <ErrorAlert error={formError} />
            <Button type="submit" disabled={!canSubmit}>
              {busy ? "Adding..." : "Add time off"}
            </Button>
          </form>
        )}

        {items === null && !error && <p className="text-sm text-muted-foreground">Loading...</p>}
        {items !== null && upcoming.length === 0 && (
          <p className="text-sm text-muted-foreground">No upcoming time off.</p>
        )}
        {upcoming.length > 0 && (
          <ul className="divide-y rounded-md border">
            {upcoming.map((item) => (
              <li
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 text-sm"
              >
                <span>
                  <span className="font-medium">{shortDate(item.unavailableDate)}</span>
                  <span className="ml-3 font-mono">{describe(item)}</span>
                  {item.reason && <span className="ml-3 text-muted-foreground">{item.reason}</span>}
                </span>
                {canWrite && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove time off on ${shortDate(item.unavailableDate)}`}
                    onClick={() => remove(item)}
                  >
                    <Trash2 aria-hidden />
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}

