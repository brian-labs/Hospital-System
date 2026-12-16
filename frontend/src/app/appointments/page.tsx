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

type AppointmentRescheduleHistory = {
  originalAppointmentId: number;
  replacementAppointmentId: number;
  patientId: number;
  originalDoctorId: number;
  originalAppointmentDate: string;
  originalAppointmentTime: string;
  replacementDoctorId: number;
  replacementAppointmentDate: string;
  replacementAppointmentTime: string;
  rescheduledByStaffId: number;
  rescheduledByStaffName: string;
  rescheduledAt: string;
};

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
  BOOKED: { label: "Booked", variant: "secondary" },
  CHECKED_IN: { label: "Checked in", variant: "default" },
  COMPLETED: { label: "Completed", variant: "outline" },
  CANCELLED: { label: "Cancelled", variant: "destructive" },
  NO_SHOW: { label: "No-show", variant: "destructive" },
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
  const searchParams = useSearchParams();

  const startOnNeeds =
    searchParams.get("filter") === "needs-reschedule";
  const startOnHistory =
    searchParams.get("view") === "history";

  if (!session) return null;

  return (
    <AppointmentsView
      session={session}
      startOnNeeds={startOnNeeds}
      startOnHistory={startOnHistory}
    />
  );
}

function AppointmentsView({
  session,
  startOnNeeds,
  startOnHistory,
}: {
  session: Session;
  startOnNeeds: boolean;
  startOnHistory: boolean;
}) {
  const router = useRouter();

  const [date, setDate] = useState("");
  const [page, setPage] = useState(0);
  const [historyPage, setHistoryPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);

  const [data, setData] =
    useState<PageResponse<Appointment> | null>(null);
  const [historyData, setHistoryData] =
    useState<PageResponse<AppointmentRescheduleHistory> | null>(null);

  const [error, setError] = useState<unknown>(null);
  const [historyError, setHistoryError] = useState<unknown>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const [needsOnly, setNeedsOnly] = useState(startOnNeeds);
  const [historyOnly, setHistoryOnly] = useState(startOnHistory);

  const { doctors } = useDoctors(true);

  const patients = usePatientLookup(
    data?.content.map((appointment) => appointment.patientId) ?? [],
    true
  );

  const historyPatients = usePatientLookup(
    historyData?.content.map((item) => item.patientId) ?? [],
    true
  );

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

  // Keep the selected view in sync with URL navigation.
  // Do not clear fetched data here: router.replace() also changes
  // the URL and can otherwise erase a request that just completed.
  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setNeedsOnly(startOnNeeds);
    setHistoryOnly(startOnHistory);
    setPage(0);
    setHistoryPage(0);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [startOnNeeds, startOnHistory]);

  // Normal appointments and rescheduling queue.
  useEffect(() => {
    if (historyOnly) return;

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
      `${path}?${params.toString()}`,
      { cache: "no-store" }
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
  }, [page, date, needsOnly, historyOnly, reloadKey]);

  // Rescheduling history.
  useEffect(() => {
    if (!historyOnly || !canReschedule) return;

    let cancelled = false;

    const params = new URLSearchParams({
      page: String(historyPage),
      size: "20",
    });

    api<PageResponse<AppointmentRescheduleHistory>>(
      `/api/appointments/reschedule-history?${params.toString()}`,
      { cache: "no-store" }
    )
      .then((result) => {
        if (!cancelled) {
          setHistoryData(result);
          setHistoryError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setHistoryError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [historyOnly, historyPage, canReschedule, reloadKey]);

  const isToday = date !== "" && date === todayIso();

  const dayLabel =
    date === ""
      ? ""
      : isToday
        ? "today"
        : `on ${dateOnly(date)}`;

  function showDate(next: string) {
    setHistoryOnly(false);
    setNeedsOnly(false);
    setPage(0);
    setData(null);
    setError(null);
    setDate(next);
    setReloadKey((key) => key + 1);

    router.replace("/appointments");
  }

  function showAllAppointments() {
    setHistoryOnly(false);
    setNeedsOnly(false);
    setDate("");
    setPage(0);
    setData(null);
    setError(null);
    setReloadKey((key) => key + 1);

    router.replace("/appointments");
  }

  function showNeedsReschedule() {
    if (!canReschedule) return;

    setHistoryOnly(false);
    setNeedsOnly(true);
    setDate("");
    setPage(0);
    setData(null);
    setError(null);
    setReloadKey((key) => key + 1);

    router.replace("/appointments?filter=needs-reschedule");
  }

  function showHistory() {
    if (!canReschedule) return;

    setHistoryOnly(true);
    setNeedsOnly(false);
    setDate("");
    setPage(0);
    setHistoryPage(0);
    setData(null);
    setHistoryData(null);
    setError(null);
    setHistoryError(null);

    router.replace("/appointments?view=history");
  }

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

  async function createInvoice(appointment: Appointment) {
    setBusyId(appointment.appointmentId);

    try {
      const invoice = await api<Invoice>(
        `/api/invoices/from-appointment/${appointment.appointmentId}`,
        { method: "POST" }
      );

      toast.success("Invoice created");
      router.push(`/invoices/${invoice.invoiceId}`);
    } catch (e) {
      const alreadyBilled =
        e instanceof ApiRequestError && e.status === 409;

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
      doctors.find((doctor) => doctor.doctorId === id)?.fullName ??
      `Doctor #${id}`
    );
  }

  const viewTitle = historyOnly
    ? "Rescheduling history"
    : needsOnly
      ? "Rescheduling queue"
      : date === ""
        ? "All appointments"
        : isToday
          ? "Today's appointments"
          : `Appointments on ${dateOnly(date)}`;

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Page header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Outpatient</span>
              <span>/</span>
              <span className="text-foreground">Appointments</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              Appointments
            </h1>

            <p className="max-w-2xl text-sm text-muted-foreground">
              Manage patient appointments, doctor schedules, visits and
              billing from one place.
            </p>
          </div>

          {canWrite && (
            <Link
              href="/appointments/new"
              className={buttonVariants({ size: "lg" })}
            >
              <span className="mr-2 text-lg">+</span>
              Book appointment
            </Link>
          )}
        </div>

        {/* Rescheduling reminder */}
        {canReschedule && !historyOnly && (
          <Card className="overflow-hidden border-amber-500/40 bg-amber-500/[0.04]">
            <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-amber-500/10 text-xl text-amber-600">
                  !
                </div>

                <div className="space-y-1">
                  <h2 className="font-semibold">
                    Rescheduling requires attention
                  </h2>

                  <p className="max-w-2xl text-sm leading-relaxed text-muted-foreground">
                    Some appointments may have been affected by doctor
                    unavailability. Review the queue and arrange new
                    appointment times for affected patients.
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                variant="outline"
                onClick={showNeedsReschedule}
                disabled={needsOnly}
              >
                {needsOnly ? "Viewing queue" : "Review queue"}
                <span className="ml-2">→</span>
              </Button>
            </div>
          </Card>
        )}

        {/* Summary cards */}
        {!historyOnly && (
          <div className="grid gap-4 sm:grid-cols-2">
            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-muted-foreground">
                  {needsOnly
                    ? "Appointments needing attention"
                    : date === ""
                      ? "Total appointments"
                      : isToday
                        ? "Today's appointments"
                        : "Appointments on selected date"}
                </div>

                <div className="flex size-10 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <span className="text-lg">▤</span>
                </div>
              </div>

              <div className="mt-3">
                <p className="text-3xl font-bold tabular-nums">
                  {data ? data.totalElements : "—"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data
                    ? "Matching appointments"
                    : "Loading appointment data"}
                </p>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between">
                <div className="text-sm font-medium text-muted-foreground">
                  Current view
                </div>

                <div className="flex size-10 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                  <span className="text-lg">◷</span>
                </div>
              </div>

              <div className="mt-3">
                <p className="text-xl font-semibold">
                  {needsOnly
                    ? "Needs reschedule"
                    : date === ""
                      ? "All dates"
                      : isToday
                        ? "Today"
                        : dateOnly(date)}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {data
                    ? `Page ${data.page + 1} of ${Math.max(data.totalPages, 1)}`
                    : "Appointment register"}
                </p>
              </div>
            </Card>
          </div>
        )}

        {/* Filters and tabs */}
        <Card className="p-5">
          <div className="flex flex-col gap-4">
            <div>
              <h2 className="font-semibold">
                {historyOnly ? "Rescheduling records" : "Find appointments"}
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {historyOnly
                  ? "Review previous appointment changes and the staff members who handled them."
                  : "Select a date or switch to the rescheduling queue."}
              </p>
            </div>

            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              {!historyOnly && (
                <div className="flex flex-wrap items-center gap-2">
                  <Input
                    type="date"
                    className="w-full sm:w-[190px]"
                    value={date}
                    onChange={(e) => showDate(e.target.value)}
                    disabled={needsOnly}
                  />

                  <Button
                    size="sm"
                    variant={
                      isToday && !needsOnly ? "default" : "outline"
                    }
                    aria-pressed={isToday && !needsOnly}
                    onClick={() => showDate(todayIso())}
                  >
                    Today
                  </Button>

                  <Button
                    size="sm"
                    variant={
                      date === "" && !needsOnly ? "default" : "outline"
                    }
                    aria-pressed={date === "" && !needsOnly}
                    onClick={() => showDate("")}
                  >
                    All dates
                  </Button>
                </div>
              )}

              {canReschedule && (
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant={!needsOnly && !historyOnly ? "default" : "outline"}
                    onClick={showAllAppointments}
                    aria-pressed={!needsOnly && !historyOnly}
                  >
                    All appointments
                  </Button>

                  <Button
                    size="sm"
                    variant={needsOnly ? "default" : "outline"}
                    onClick={showNeedsReschedule}
                    aria-pressed={needsOnly}
                  >
                    <span className="mr-2">!</span>
                    Needs reschedule
                  </Button>

                  <Button
                    size="sm"
                    variant={historyOnly ? "default" : "outline"}
                    onClick={showHistory}
                    aria-pressed={historyOnly}
                  >
                    History
                  </Button>
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Register heading */}
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">
              {viewTitle}
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              {historyOnly
                ? historyData
                  ? `Showing ${historyData.content.length} history records on this page`
                  : "Previous appointment changes"
                : data
                  ? `Showing ${data.content.length} appointments on this page`
                  : "Appointment records"}
            </p>
          </div>

          {(historyOnly ? historyData : data) && (
            <Badge
              variant="outline"
              className="w-fit"
            >
              {historyOnly
                ? "Rescheduling history"
                : needsOnly
                  ? "Rescheduling queue"
                  : date === ""
                    ? "All appointments"
                    : isToday
                      ? "Today"
                      : "Filtered by date"}
            </Badge>
          )}
        </div>

        {/* History view */}
        {historyOnly ? (
          <>
            <ErrorAlert error={historyError} />

            <Card className="overflow-hidden bg-background">
              <div className="border-b p-5">
                <h2 className="text-lg font-semibold">
                  Rescheduling history
                </h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  A record of appointment changes made by authorized staff.
                </p>
              </div>

              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="pl-5">Patient</TableHead>
                      <TableHead>Original appointment</TableHead>
                      <TableHead>New appointment</TableHead>
                      <TableHead>Rescheduled by</TableHead>
                      <TableHead className="pr-5">Date recorded</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {historyData?.content.map((item) => {
                      const patient = historyPatients[item.patientId];

                      return (
                        <TableRow key={item.replacementAppointmentId}>
                          <TableCell className="min-w-[160px] pl-5">
                            <Link
                              href={`/patients/${item.patientId}`}
                              className="font-medium transition-colors hover:text-primary hover:underline"
                            >
                              {patient?.fullName ?? `Patient #${item.patientId}`}
                            </Link>

                            {patient && (
                              <div className="mt-1 font-mono text-xs text-muted-foreground">
                                {patient.mrn}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="min-w-[190px]">
                            <div className="font-medium">
                              {dateOnly(item.originalAppointmentDate)}
                            </div>
                            <div className="font-mono text-sm text-muted-foreground">
                              {hhmm(item.originalAppointmentTime)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Doctor #{item.originalDoctorId}
                            </div>
                          </TableCell>

                          <TableCell className="min-w-[190px]">
                            <div className="font-medium text-primary">
                              {dateOnly(item.replacementAppointmentDate)}
                            </div>
                            <div className="font-mono text-sm">
                              {hhmm(item.replacementAppointmentTime)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Doctor #{item.replacementDoctorId}
                            </div>
                          </TableCell>

                          <TableCell className="min-w-[160px]">
                            <div className="font-medium">
                              {item.rescheduledByStaffName}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                              Staff #{item.rescheduledByStaffId}
                            </div>
                          </TableCell>

                          <TableCell className="min-w-[170px] pr-5 text-sm text-muted-foreground">
                            {new Date(item.rescheduledAt).toLocaleString(
                              "en-KE",
                              {
                                dateStyle: "medium",
                                timeStyle: "short",
                              }
                            )}
                          </TableCell>
                        </TableRow>
                      );
                    })}

                    {historyData && historyData.content.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-64 text-center"
                        >
                          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-2xl text-muted-foreground">
                              ◷
                            </div>
                            <div>
                              <p className="font-semibold">
                                No rescheduling history
                              </p>
                              <p className="mt-1 text-sm text-muted-foreground">
                                Previous appointment changes will appear here.
                              </p>
                            </div>
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!historyData && !historyError && (
                      <TableRow>
                        <TableCell
                          colSpan={5}
                          className="h-40 text-center text-sm text-muted-foreground"
                        >
                          Loading rescheduling history...
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* History pagination */}
            {historyData && historyData.totalPages > 1 && (
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Page{" "}
                  <span className="font-medium text-foreground">
                    {historyData.page + 1}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-foreground">
                    {historyData.totalPages}
                  </span>
                  {" · "}
                  {historyData.totalElements} records
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={historyPage === 0}
                    onClick={() => setHistoryPage((p) => p - 1)}
                  >
                    ← Previous
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={historyPage + 1 >= historyData.totalPages}
                    onClick={() => setHistoryPage((p) => p + 1)}
                  >
                    Next →
                  </Button>
                </div>
              </div>
            )}
          </>
        ) : (
          <>
            <ErrorAlert error={error} />

            {/* Appointment table */}
            <Card className="overflow-hidden bg-background">
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-muted/40 hover:bg-muted/40">
                      <TableHead className="h-12 pl-5">Date</TableHead>
                      <TableHead>Time</TableHead>
                      <TableHead>Patient</TableHead>
                      <TableHead>Doctor</TableHead>
                      <TableHead>Status</TableHead>
                      {showActions && (
                        <TableHead className="pr-5">Actions</TableHead>
                      )}
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {data?.content.map((appointment) => {
                      const patient = patients[appointment.patientId];
                      const badge = STATUS_BADGE[appointment.status];
                      const actions = ACTIONS[appointment.status];

                      return (
                        <TableRow
                          key={appointment.appointmentId}
                          className="transition-colors hover:bg-muted/30"
                        >
                          <TableCell className="whitespace-nowrap pl-5 font-medium">
                            {appointment.appointmentDate}
                          </TableCell>

                          <TableCell className="whitespace-nowrap font-mono text-sm">
                            {hhmm(appointment.appointmentTime)}
                          </TableCell>

                          <TableCell className="min-w-[190px]">
                            <div className="font-medium">
                              <Link
                                href={`/patients/${appointment.patientId}`}
                                className="transition-colors hover:text-primary hover:underline"
                              >
                                {patient
                                  ? patient.fullName
                                  : `Patient #${appointment.patientId}`}
                              </Link>
                            </div>

                            {patient && (
                              <div className="mt-1 font-mono text-xs text-muted-foreground">
                                {patient.mrn}
                              </div>
                            )}
                          </TableCell>

                          <TableCell className="min-w-[160px]">
                            <Link
                              href={`/doctors/${appointment.doctorId}`}
                              className="font-medium transition-colors hover:text-primary hover:underline"
                            >
                              {doctorName(appointment.doctorId)}
                            </Link>
                          </TableCell>

                          <TableCell className="min-w-[150px]">
                            {appointment.status === "RESCHEDULE_REQUIRED" ? (
                              <StatusBadge status={appointment.status} />
                            ) : (
                              <Badge
                                variant={badge.variant}
                                className="whitespace-nowrap"
                              >
                                {badge.label}
                              </Badge>
                            )}

                            {appointment.rescheduledToAppointmentId !== null && (
                              <div className="mt-2 text-xs leading-relaxed text-muted-foreground">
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
                            <TableCell className="min-w-[180px] pr-5">
                              <div className="flex flex-wrap gap-2">
                                {canWrite &&
                                  actions.map((action) => (
                                    <Button
                                      key={action.target}
                                      size="sm"
                                      variant={action.variant}
                                      disabled={
                                        busyId === appointment.appointmentId
                                      }
                                      onClick={() =>
                                        changeStatus(appointment, action)
                                      }
                                    >
                                      {action.label}
                                    </Button>
                                  ))}

                                {appointment.status === "RESCHEDULE_REQUIRED" &&
                                  canReschedule && (
                                    <Link
                                      href={`/appointments/new?reschedule=${appointment.appointmentId}`}
                                      className={buttonVariants({ size: "sm" })}
                                    >
                                      Reschedule
                                    </Link>
                                  )}

                                {appointment.status === "CHECKED_IN" &&
                                  canRecordNotes && (
                                    <Link
                                      href={`/appointments/${appointment.appointmentId}/visit-note`}
                                      className={buttonVariants({ size: "sm" })}
                                    >
                                      Record note
                                    </Link>
                                  )}

                                {appointment.status === "COMPLETED" &&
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

                                {appointment.status === "COMPLETED" &&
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
                                      {appointment.invoiceStatus === "PAID"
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
                                        busyId === appointment.appointmentId
                                      }
                                      onClick={() => createInvoice(appointment)}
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

                    {data && data.content.length === 0 && (
                      <TableRow>
                        <TableCell
                          colSpan={showActions ? 6 : 5}
                          className="h-64 text-center"
                        >
                          <div className="mx-auto flex max-w-sm flex-col items-center gap-3">
                            <div className="flex size-12 items-center justify-center rounded-full bg-muted text-2xl text-muted-foreground">
                              ▤
                            </div>

                            <div>
                              <p className="font-semibold">
                                {needsOnly
                                  ? "No appointments need rescheduling"
                                  : date === ""
                                    ? "No appointments found"
                                    : isToday
                                      ? "No appointments today"
                                      : `No appointments ${dayLabel}`}
                              </p>

                              <p className="mt-1 text-sm text-muted-foreground">
                                {needsOnly
                                  ? "There are currently no appointments in the rescheduling queue."
                                  : canWrite
                                    ? "You can book a new appointment when needed."
                                    : "Try changing your selected date or filter."}
                              </p>
                            </div>

                            {!needsOnly && canWrite && (
                              <Link
                                href="/appointments/new"
                                className={buttonVariants({
                                  size: "sm",
                                  variant: "outline",
                                })}
                              >
                                Book appointment
                              </Link>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    )}

                    {!data && !error && (
                      <TableRow>
                        <TableCell
                          colSpan={showActions ? 6 : 5}
                          className="h-40 text-center text-sm text-muted-foreground"
                        >
                          Loading appointments...
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </Card>

            {/* Appointment pagination */}
            {data && data.totalPages > 1 && (
              <div className="flex flex-col gap-3 rounded-xl border bg-card p-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-sm text-muted-foreground">
                  Page{" "}
                  <span className="font-medium text-foreground">
                    {data.page + 1}
                  </span>{" "}
                  of{" "}
                  <span className="font-medium text-foreground">
                    {data.totalPages}
                  </span>
                  {" · "}
                  {data.totalElements} total appointments
                </p>

                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page === 0}
                    onClick={() => setPage(page - 1)}
                  >
                    ← Previous
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    disabled={page + 1 >= data.totalPages}
                    onClick={() => setPage(page + 1)}
                  >
                    Next →
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
