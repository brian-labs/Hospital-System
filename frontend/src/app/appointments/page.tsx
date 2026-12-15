"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api, ApiRequestError } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { useDoctors, usePatientLookup } from "@/lib/lookups";
import { dateOnly } from "@/lib/format";
import { hhmm, todayIso } from "@/lib/slots";
import type { Appointment, AppointmentState, Invoice, PageResponse } from "@/lib/types";
import type { Session } from "@/lib/session";
import { useSession } from "@/lib/useSession";

type StatusAction = {
  label: string;
  target: AppointmentState;
  variant: "default" | "outline";
  confirm?: string;
};

// Mirrors the backend transition table. Completing is done by recording the visit note.
const ACTIONS: Record<AppointmentState, StatusAction[]> = {
  BOOKED: [
    { label: "Check in", target: "CHECKED_IN", variant: "default" },
    {
      label: "Cancel",
      target: "CANCELLED",
      variant: "outline",
      confirm: "Cancel this appointment?",
    },
    {
      label: "No-show",
      target: "NO_SHOW",
      variant: "outline",
      confirm: "Mark this patient as a no-show?",
    },
  ],
  CHECKED_IN: [],
  COMPLETED: [],
  CANCELLED: [],
  NO_SHOW: [],
};

const STATUS_BADGE: Record<
  AppointmentState,
  { label: string; variant: "default" | "secondary" | "outline" | "destructive" }
> = {
  BOOKED: { label: "Booked", variant: "secondary" },
  CHECKED_IN: { label: "Checked in", variant: "default" },
  COMPLETED: { label: "Completed", variant: "outline" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
  NO_SHOW: { label: "No-show", variant: "destructive" },
};

export default function AppointmentsPage() {
  const session = useSession();
  // The view only mounts in the browser once the session is known, so reading the
  // current date in its initial state never happens during the build-time prerender.
  if (!session) return null;
  return <AppointmentsView session={session} />;
}

function AppointmentsView({ session }: { session: Session }) {
  const router = useRouter();
  const [date, setDate] = useState("");
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [data, setData] = useState<PageResponse<Appointment> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const { doctors } = useDoctors(true);
  const patients = usePatientLookup(data?.content.map((a) => a.patientId) ?? [], true);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), size: "20" });
    if (date) params.set("date", date);

    api<PageResponse<Appointment>>(`/api/appointments?${params.toString()}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });

    return () => {
      cancelled = true;
    };
  }, [page, date, reloadKey]);

  // which day the list is showing, in words, for the count and the empty message
  const isToday = date !== "" && date === todayIso();
  const dayLabel = date === "" ? "" : isToday ? "today" : `on ${dateOnly(date)}`;

  function showDate(next: string) {
    setPage(0);
    // clear the old rows so they are never shown under the new date
    setData(null);
    setError(null);
    setDate(next);
    // picking the same date again (for example Today twice) still refreshes the list
    setReloadKey((key) => key + 1);
  }

  const canWrite = session.permissions.includes("APPOINTMENT_WRITE");
  const canRecordNotes = session.permissions.includes("VISITNOTE_WRITE");
  const canReadNotes = session.permissions.includes("VISITNOTE_READ");
  const canInvoice = session.permissions.includes("INVOICE_WRITE");
  const showActions = canWrite || canRecordNotes || canReadNotes || canInvoice;

  async function changeStatus(appointment: Appointment, action: StatusAction) {
    if (action.confirm && !window.confirm(action.confirm)) return;
    setBusyId(appointment.appointmentId);
    try {
      await api<Appointment>(`/api/appointments/${appointment.appointmentId}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: action.target }),
      });
      toast.success(`${action.label}: done`);
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }
  async function createInvoice(appointment: Appointment) {
    setBusyId(appointment.appointmentId);
    try {
      const invoice = await api<Invoice>(
        `/api/invoices/from-appointment/${appointment.appointmentId}`,
        { method: "POST" },
      );
      toast.success("Invoice created");
      router.push(`/invoices/${invoice.invoiceId}`);
    } catch (e) {
      const alreadyBilled = e instanceof ApiRequestError && e.status === 409;
      toast.error(alreadyBilled ? `${errorMessage(e)}. Find it under Invoices.` : errorMessage(e));
    } finally {
      // Next keeps this page alive when you navigate away, so always release the button
      setBusyId(null);
    }
  }

  function doctorName(id: number): string {
    return doctors.find((d) => d.doctorId === id)?.fullName ?? `Doctor #${id}`;
  }

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Appointments</h1>
        {canWrite && (
          <Link href="/appointments/new" className={buttonVariants()}>
            Book appointment
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <Input
          type="date"
          className="w-auto"
          value={date}
          onChange={(e) => showDate(e.target.value)}
        />
        <Button
          variant={isToday ? "default" : "outline"}
          aria-pressed={isToday}
          onClick={() => showDate(todayIso())}
        >
          Today
        </Button>
        <Button
          variant={date === "" ? "default" : "outline"}
          aria-pressed={date === ""}
          onClick={() => showDate("")}
        >
          All dates
        </Button>
      </div>

      {data && (
        <p className="text-sm text-muted-foreground" aria-live="polite">
          {data.totalElements === 0
            ? date === ""
              ? "No appointments"
              : `No appointments ${dayLabel}`
            : `${data.totalElements} ${data.totalElements === 1 ? "appointment" : "appointments"}${
                date === "" ? "" : ` ${dayLabel}`
              }`}
        </p>
      )}

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Time</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Doctor</TableHead>
              <TableHead>Status</TableHead>
              {showActions && <TableHead>Actions</TableHead>}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.content.map((appointment) => {
              const patient = patients[appointment.patientId];
              const badge = STATUS_BADGE[appointment.status];
              const actions = ACTIONS[appointment.status];
              return (
                <TableRow key={appointment.appointmentId}>
                  <TableCell>{appointment.appointmentDate}</TableCell>
                  <TableCell className="font-mono">{hhmm(appointment.appointmentTime)}</TableCell>
                  <TableCell>
                    <div className="font-medium">
                      {patient ? patient.fullName : `Patient #${appointment.patientId}`}
                    </div>
                    {patient && (
                      <div className="font-mono text-xs text-muted-foreground">{patient.mrn}</div>
                    )}
                  </TableCell>
                  <TableCell>{doctorName(appointment.doctorId)}</TableCell>
                  <TableCell>
                    <Badge variant={badge.variant}>{badge.label}</Badge>
                  </TableCell>
                  {showActions && (
                    <TableCell>
                      <div className="flex gap-2">
                        {canWrite &&
                          actions.map((action) => (
                            <Button
                              key={action.target}
                              size="sm"
                              variant={action.variant}
                              disabled={busyId === appointment.appointmentId}
                              onClick={() => changeStatus(appointment, action)}
                            >
                              {action.label}
                            </Button>
                          ))}
                        {appointment.status === "CHECKED_IN" && canRecordNotes && (
                          <Link
                            href={`/appointments/${appointment.appointmentId}/visit-note`}
                            className={buttonVariants({ size: "sm" })}
                          >
                            Record note
                          </Link>
                        )}
                        {appointment.status === "COMPLETED" && canReadNotes && (
                          <Link
                            href={`/appointments/${appointment.appointmentId}/visit-note`}
                            className={buttonVariants({ size: "sm", variant: "outline" })}
                          >
                            View note
                          </Link>
                        )}
                        {appointment.status === "COMPLETED" && canInvoice && (
  appointment.invoiceId !== null ? (
    <Link
      href={`/invoices/${appointment.invoiceId}`}
      className={buttonVariants({ size: "sm", variant: "outline" })}
    >
      View invoice
      {appointment.invoiceStatus === "PAID"
        ? " · Paid"
        : appointment.invoiceStatus === "PARTIALLY_PAID"
          ? " · Partially paid"
          : appointment.invoiceStatus === "CANCELLED"
            ? " · Cancelled"
            : " · Unpaid"}
    </Link>
  ) : (
    <Button
      size="sm"
      variant="outline"
      disabled={busyId === appointment.appointmentId}
      onClick={() => createInvoice(appointment)}
    >
      Create invoice
    </Button>
  )
)}                     </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
            {data && data.content.length === 0 && (
              <TableRow>
                <TableCell colSpan={showActions ? 6 : 5} className="text-muted-foreground">
                  {date === ""
                    ? "No appointments found"
                    : isToday
                      ? canWrite
                        ? "No appointments today. Use Book appointment to add one."
                        : "No appointments today"
                      : `No appointments ${dayLabel}`}
                </TableCell>
              </TableRow>
            )}
            {!data && !error && (
              <TableRow>
                <TableCell colSpan={showActions ? 6 : 5} className="text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm text-muted-foreground">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {data.page + 1} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </AppShell>
  );
}
