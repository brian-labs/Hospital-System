"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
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
import type {
  Appointment,
  AppointmentState,
  Invoice,
  PageResponse,
} from "@/lib/types";
import type { Session } from "@/lib/session";
import { useSession } from "@/lib/useSession";

type StatusAction = {
  label: string;
  target: AppointmentState;
  variant: "default" | "outline";
  confirm?: string;
};

// Mirrors the backend transition table.
const ACTIONS: Record<AppointmentState, StatusAction[]> = {
  BOOKED: [
    {
      label: "Check in",
      target: "CHECKED_IN",
      variant: "default",
    },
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
  RESCHEDULE_REQUIRED: [
    {
      label: "Cancel",
      target: "CANCELLED",
      variant: "outline",
      confirm: "Cancel this appointment?",
    },
  ],
};

const STATUS_BADGE: Record<
  AppointmentState,
  {
    label: string;
    variant: "default" | "secondary" | "outline" | "destructive";
  }
> = {
  BOOKED: {
    label: "Booked",
    variant: "secondary",
  },
  CHECKED_IN: {
    label: "Checked in",
    variant: "default",
  },
  COMPLETED: {
    label: "Completed",
    variant: "outline",
  },
  CANCELLED: {
    label: "Cancelled",
    variant: "destructive",
  },
  NO_SHOW: {
    label: "No-show",
    variant: "destructive",
  },
  RESCHEDULE_REQUIRED: {
    label: "Needs reschedule",
    variant: "outline",
  },
};

export default function AppointmentsPage() {
  return (
    <Suspense fallback={null}>
      <AppointmentsRoute />
    </Suspense>
  );
}

function AppointmentsRoute() {
  const session = useSession();

  const startOnNeeds =
    useSearchParams().get("filter") === "needs-reschedule";

  if (!session) return null;

  return (
    <AppointmentsView
      session={session}
      startOnNeeds={startOnNeeds}
    />
  );
}

function AppointmentsView({
  session,
  startOnNeeds,
}: {
  session: Session;
  startOnNeeds: boolean;
}) {
  const router = useRouter();

  const [date, setDate] = useState("");
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] =
    useState<PageResponse<Appointment> | null>(null);

  const [error, setError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [needsOnly, setNeedsOnly] = useState(startOnNeeds);

  const { doctors } = useDoctors(true);

  const patients = usePatientLookup(
    data?.content.map((a) => a.patientId) ?? [],
    true
  );

  // Load appointments.
  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams({
      page: String(page),
      size: "20",
    });

    if (date && !needsOnly) {
      params.set("date", date);
    }

    const path = needsOnly
      ? "/api/appointments/reschedule-required"
      : "/api/appointments";

    api<PageResponse<Appointment>>(
      `${path}?${params.toString()}`
    )
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, date, needsOnly, reloadKey]);

  const isToday =
    date !== "" && date === todayIso();

  const dayLabel =
    date === ""
      ? ""
      : isToday
        ? "today"
        : `on ${dateOnly(date)}`;

  function showDate(next: string) {
    setNeedsOnly(false);
    setPage(0);
    setData(null);
    setError(null);
    setDate(next);
    setReloadKey((key) => key + 1);
  }

  function showNeedsReschedule() {
    setPage(0);
    setData(null);
    setError(null);
    setNeedsOnly(true);
    setReloadKey((key) => key + 1);
  }

  const canWrite =
    session.permissions.includes("APPOINTMENT_WRITE");

  const canReschedule =
    session.permissions.includes("APPOINTMENT_RESCHEDULE");

  const canRecordNotes =
    session.permissions.includes("VISITNOTE_WRITE");

  const canReadNotes =
    session.permissions.includes("VISITNOTE_READ");

  const canInvoice =
    session.permissions.includes("INVOICE_WRITE");

  const showActions =
    canWrite ||
    canReschedule ||
    canRecordNotes ||
    canReadNotes ||
    canInvoice;

  // Change appointment status.
  async function changeStatus(
    appointment: Appointment,
    action: StatusAction
  ) {
    if (
      action.confirm &&
      !window.confirm(action.confirm)
    ) {
      return;
    }

    setBusyId(appointment.appointmentId);

    try {
      await api<Appointment>(
        `/api/appointments/${appointment.appointmentId}/status`,
        {
          method: "PATCH",
          body: JSON.stringify({
            status: action.target,
          }),
        }
      );

      toast.success(`${action.label}: done`);
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  // Create invoice.
  async function createInvoice(appointment: Appointment) {
    setBusyId(appointment.appointmentId);

    try {
      const invoice = await api<Invoice>(
        `/api/invoices/from-appointment/${appointment.appointmentId}`,
        {
          method: "POST",
        }
      );

      toast.success("Invoice created");
      router.push(`/invoices/${invoice.invoiceId}`);
    } catch (e) {
      const alreadyBilled =
        e instanceof ApiRequestError &&
        e.status === 409;

      toast.error(
        alreadyBilled
          ? `${errorMessage(e)}. Find it under Invoices.`
          : errorMessage(e)
      );
    } finally {
      setBusyId(null);
    }
  }

  function doctorName(id: number): string {
    return (
      doctors.find((d) => d.doctorId === id)?.fullName ??
      `Doctor #${id}`
    );
  }

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        {/* Page heading */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Appointments
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage appointments, patient visits and scheduling.
            </p>
          </div>

          {canWrite && (
            <Link
              href="/appointments/new"
              className={buttonVariants()}
            >
              Book appointment
            </Link>
          )}
        </div>

        {/* Staff rescheduling reminder */}
        {canReschedule && (
          <Card className="border-amber-500/40 bg-amber-500/5 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  Rescheduling requires attention
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  Review appointments affected by doctor unavailability
                  and arrange new times for the affected patients.
                </p>
              </div>

              <Link
                href="/appointments?filter=needs-reschedule"
                className={buttonVariants({ size: "sm" })}
              >
                Review queue
              </Link>
            </div>
          </Card>
        )}

        {/* Filters */}
        <Card className="p-4">
          <div className="space-y-3">
            <div>
              <h2 className="text-sm font-semibold">
                Filter appointments
              </h2>
              <p className="text-sm text-muted-foreground">
                Find appointments by date or rescheduling status.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                className="w-auto"
                value={date}
                onChange={(e) => showDate(e.target.value)}
              />

              <Button
                variant={
                  isToday && !needsOnly ? "default" : "outline"
                }
                aria-pressed={isToday && !needsOnly}
                onClick={() => showDate(todayIso())}
              >
                Today
              </Button>

              <Button
                variant={
                  date === "" && !needsOnly ? "default" : "outline"
                }
                aria-pressed={date === "" && !needsOnly}
                onClick={() => showDate("")}
              >
                All dates
              </Button>

              {canReschedule && (
                <Button
                  variant={needsOnly ? "default" : "outline"}
                  aria-pressed={needsOnly}
                  onClick={showNeedsReschedule}
                >
                  Needs reschedule
                </Button>
              )}
            </div>
          </div>
        </Card>

        {/* Appointment summary */}
        {data && (
          <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
            <div>
              <p className="text-sm text-muted-foreground">
                {needsOnly
                  ? "Appointments requiring rescheduling"
                  : date === ""
                    ? "Total appointments"
                    : `Appointments ${dayLabel}`}
              </p>

              <p
                className="mt-1 text-2xl font-semibold"
                aria-live="polite"
              >
                {data.totalElements}
              </p>
            </div>

            <Badge variant={needsOnly ? "outline" : "secondary"}>
              {needsOnly
                ? "Needs reschedule"
                : date === ""
                  ? "All dates"
                  : isToday
                    ? "Today"
                    : "Selected date"}
            </Badge>
          </Card>
        )}

        <ErrorAlert error={error} />

        {/* Appointments table */}
        <Card className="overflow-x-auto bg-background">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Patient</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Status</TableHead>
                {showActions && (
                  <TableHead>Actions</TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {data?.content.map((appointment) => {
                const patient =
                  patients[appointment.patientId];

                const badge =
                  STATUS_BADGE[appointment.status];

                const actions =
                  ACTIONS[appointment.status];

                return (
                  <TableRow
                    key={appointment.appointmentId}
                  >
                    <TableCell>
                      {appointment.appointmentDate}
                    </TableCell>

                    <TableCell className="font-mono">
                      {hhmm(appointment.appointmentTime)}
                    </TableCell>

                    <TableCell>
                      <div className="font-medium">
                        {patient
                          ? patient.fullName
                          : `Patient #${appointment.patientId}`}
                      </div>

                      {patient && (
                        <div className="font-mono text-xs text-muted-foreground">
                          {patient.mrn}
                        </div>
                      )}
                    </TableCell>

                    <TableCell>
                      {doctorName(appointment.doctorId)}
                    </TableCell>

                    <TableCell>
                      {appointment.status ===
                      "RESCHEDULE_REQUIRED" ? (
                        <StatusBadge
                          status={appointment.status}
                        />
                      ) : (
                        <Badge variant={badge.variant}>
                          {badge.label}
                        </Badge>
                      )}

                      {appointment.rescheduledToAppointmentId !==
                        null && (
                        <div className="mt-1 text-xs text-muted-foreground">
                          Moved to appointment #
                          {appointment.rescheduledToAppointmentId}

                          {appointment.rescheduledAt &&
                            ` on ${new Date(
                              appointment.rescheduledAt
                            ).toLocaleDateString("en-KE", {
                              dateStyle: "medium",
                            })}`}
                        </div>
                      )}
                    </TableCell>

                    {showActions && (
                      <TableCell>
                        <div className="flex flex-wrap gap-2">
                          {/* Status actions */}
                          {canWrite &&
                            actions.map((action) => (
                              <Button
                                key={action.target}
                                size="sm"
                                variant={action.variant}
                                disabled={
                                  busyId ===
                                  appointment.appointmentId
                                }
                                onClick={() =>
                                  changeStatus(
                                    appointment,
                                    action
                                  )
                                }
                              >
                                {action.label}
                              </Button>
                            ))}

                          {/* Reschedule */}
                          {appointment.status ===
                            "RESCHEDULE_REQUIRED" &&
                            canReschedule && (
                              <Link
                                href={`/appointments/new?reschedule=${appointment.appointmentId}`}
                                className={buttonVariants({
                                  size: "sm",
                                })}
                              >
                                Reschedule
                              </Link>
                            )}

                          {/* Record visit note */}
                          {appointment.status ===
                            "CHECKED_IN" &&
                            canRecordNotes && (
                              <Link
                                href={`/appointments/${appointment.appointmentId}/visit-note`}
                                className={buttonVariants({
                                  size: "sm",
                                })}
                              >
                                Record note
                              </Link>
                            )}

                          {/* View visit note */}
                          {appointment.status ===
                            "COMPLETED" &&
                            canReadNotes && (
                              <Link
                                href={`/appointments/${appointment.appointmentId}/visit-note`}
                                className={buttonVariants({
                                  size: "sm",
                                  variant: "outline",
                                })}
                              >
                                View note
                              </Link>
                            )}

                          {/* Invoice actions */}
                          {appointment.status ===
                            "COMPLETED" &&
                            canInvoice &&
                            (appointment.invoiceId !== null ? (
                              <Link
                                href={`/invoices/${appointment.invoiceId}`}
                                className={buttonVariants({
                                  size: "sm",
                                  variant: "outline",
                                })}
                              >
                                View invoice
                                {appointment.invoiceStatus ===
                                "PAID"
                                  ? " · Paid"
                                  : appointment.invoiceStatus ===
                                      "PARTIALLY_PAID"
                                    ? " · Partially paid"
                                    : appointment.invoiceStatus ===
                                        "CANCELLED"
                                      ? " · Cancelled"
                                      : " · Unpaid"}
                              </Link>
                            ) : (
                              <Button
                                size="sm"
                                variant="outline"
                                disabled={
                                  busyId ===
                                  appointment.appointmentId
                                }
                                onClick={() =>
                                  createInvoice(appointment)
                                }
                              >
                                Create invoice
                              </Button>
                            ))}
                        </div>
                      </TableCell>
                    )}
                  </TableRow>
                );
              })}

              {/* Empty state */}
              {data && data.content.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={showActions ? 6 : 5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    {needsOnly
                      ? "No appointments need rescheduling"
                      : date === ""
                        ? "No appointments found"
                        : isToday
                          ? canWrite
                            ? "No appointments today. Use Book appointment to add one."
                            : "No appointments today"
                          : `No appointments ${dayLabel}`}
                  </TableCell>
                </TableRow>
              )}

              {/* Loading state */}
              {!data && !error && (
                <TableRow>
                  <TableCell
                    colSpan={showActions ? 6 : 5}
                    className="py-10 text-center text-muted-foreground"
                  >
                    Loading appointments...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>

        {/* Pagination */}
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
      </div>
    </AppShell>
  );
}
