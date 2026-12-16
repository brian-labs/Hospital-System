"use client";

import {
  ArrowRight,
  CalendarCheck,
  CalendarPlus,
  CheckCircle2,
  Clock,
  CreditCard,
  Search,
  UserPlus,
  UserX,
  Users,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { api } from "@/lib/api";
import { useDoctors, usePatientLookup } from "@/lib/lookups";
import { can, roleLabel } from "@/lib/navigation";
import { todayIso } from "@/lib/slots";
import type {
  Appointment,
  Doctor,
  PageResponse,
  Patient,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";
import { cn } from "@/lib/utils";

type QueueRow = Appointment & {
  patient?: Patient;
  doctor?: Doctor;
};

type QuickAction = {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  permission: string;
};

const quickActions: QuickAction[] = [
  {
    label: "Register patient",
    description: "Create a new patient record",
    href: "/patients/new",
    icon: UserPlus,
    permission: "PATIENT_WRITE",
  },
  {
    label: "Find patient",
    description: "Search patient records",
    href: "/patients",
    icon: Search,
    permission: "PATIENT_READ",
  },
  {
    label: "Book appointment",
    description: "Schedule a patient visit",
    href: "/appointments/new",
    icon: CalendarPlus,
    permission: "APPOINTMENT_WRITE",
  },
  {
    label: "Take payment",
    description: "Manage invoices and payments",
    href: "/invoices",
    icon: CreditCard,
    permission: "PAYMENT_WRITE",
  },
];

function greeting(hour: number): string {
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

function StatCard({
  label,
  value,
  description,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  description: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className="rounded-2xl border bg-card p-5 shadow-sm transition-shadow hover:shadow-md">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-muted-foreground">
            {label}
          </p>
          <p className="mt-3 text-3xl font-bold tracking-tight tabular-nums">
            {value}
          </p>
        </div>

        <div
          className={cn(
            "flex size-11 shrink-0 items-center justify-center rounded-xl",
            tone
          )}
        >
          <Icon className="size-5" aria-hidden />
        </div>
      </div>

      <p className="mt-3 text-xs text-muted-foreground">
        {description}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const session = useSession();
  const permissions = session?.permissions ?? [];

  const canSeeAppointments = can(
    permissions,
    "APPOINTMENT_READ"
  );

  const canReschedule = can(
    permissions,
    "APPOINTMENT_RESCHEDULE"
  );

  const canReadDoctors = can(permissions, "DOCTOR_READ");
  const canReadPatients = can(permissions, "PATIENT_READ");

  const [appointments, setAppointments] =
    useState<Appointment[] | null>(null);

  const [error, setError] = useState<unknown>(null);
  const [needReschedule, setNeedReschedule] =
    useState<number | null>(null);

  useEffect(() => {
    if (!session || !canReschedule) return;

    let cancelled = false;

    api<PageResponse<Appointment>>(
      "/api/appointments/reschedule-required?size=1"
    )
      .then((page) => {
        if (!cancelled) {
          setNeedReschedule(page.totalElements);
        }
      })
      .catch(() => {
        // The reminder is optional.
      });

    return () => {
      cancelled = true;
    };
  }, [session, canReschedule]);

  useEffect(() => {
    if (!session || !canSeeAppointments) return;

    let cancelled = false;

    api<PageResponse<Appointment>>(
      `/api/appointments?date=${todayIso()}&size=100`
    )
      .then((page) => {
        if (cancelled) return;

        setAppointments(
          [...page.content].sort((a, b) =>
            a.appointmentTime.localeCompare(b.appointmentTime)
          )
        );

        setError(null);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [session, canSeeAppointments]);

  const { doctors } = useDoctors(
    canSeeAppointments && canReadDoctors
  );

  const patients = usePatientLookup(
    appointments?.map((appointment) => appointment.patientId) ?? [],
    canSeeAppointments && canReadPatients
  );

  const rows: QueueRow[] | null =
    appointments?.map((appointment) => ({
      ...appointment,
      patient: patients[appointment.patientId] ?? undefined,
      doctor: doctors.find(
        (doctor) => doctor.doctorId === appointment.doctorId
      ),
    })) ?? null;

  if (!session) return null;

  const now = new Date();

  const dateLabel = now.toLocaleDateString("en-KE", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const firstName =
    session.userName
      .split(/[.\s_-]/)
      .filter(Boolean)
      .pop() ?? session.userName;

  const displayName =
    firstName.charAt(0).toUpperCase() + firstName.slice(1);

  const actions = quickActions.filter((action) =>
    can(permissions, action.permission)
  );

  const count = (...states: Appointment["status"][]) =>
    rows?.filter((row) => states.includes(row.status)).length ?? "—";

  const appointmentCount = rows?.length ?? "—";

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-[1600px] space-y-8">
        {/* Welcome section */}
        <section className="relative overflow-hidden rounded-2xl border bg-gradient-to-br from-primary/[0.10] via-card to-card p-6 shadow-sm sm:p-8">
          <div className="pointer-events-none absolute -right-16 -top-24 size-72 rounded-full bg-primary/[0.06] blur-3xl" />

          <div className="relative flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full border bg-background/70 px-3 py-1 text-xs font-semibold text-primary">
                  Hospital management
                </span>

                <span className="text-sm text-muted-foreground">
                  {dateLabel}
                </span>
              </div>

              <div>
                <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">
                  {greeting(now.getHours())}, {displayName}
                </h1>

                <p className="mt-2 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                  Welcome back. Here&apos;s an overview of hospital
                  operations and what needs your attention today.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                <span className="inline-flex items-center gap-2 rounded-full border bg-background/70 px-3 py-1.5 text-xs font-medium">
                  <span className="size-2 rounded-full bg-emerald-500" />
                  Signed in
                </span>

                <span className="rounded-full border bg-background/70 px-3 py-1.5 text-xs font-medium text-muted-foreground">
                  {roleLabel(session.permissions)}
                </span>
              </div>
            </div>

            {can(permissions, "APPOINTMENT_READ") && (
              <Link
                href="/appointments"
                className="inline-flex shrink-0 items-center justify-center gap-2 rounded-xl bg-primary px-5 py-3 text-sm font-semibold text-primary-foreground shadow-sm transition hover:opacity-90"
              >
                View appointments
                <ArrowRight className="size-4" aria-hidden />
              </Link>
            )}
          </div>
        </section>

        {/* Rescheduling alert */}
        {canReschedule &&
          needReschedule !== null &&
          needReschedule > 0 && (
            <Link
              href="/appointments?filter=needs-reschedule"
              className="group flex flex-col justify-between gap-4 rounded-2xl border border-amber-500/40 bg-amber-500/[0.06] p-5 transition hover:border-amber-500/70 hover:bg-amber-500/[0.09] sm:flex-row sm:items-center"
            >
              <div className="flex items-start gap-3">
                <div className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600">
                  <Clock className="size-5" aria-hidden />
                </div>

                <div>
                  <p className="font-semibold">
                    {needReschedule}{" "}
                    {needReschedule === 1
                      ? "appointment needs"
                      : "appointments need"}{" "}
                    rescheduling
                  </p>

                  <p className="mt-1 text-sm text-muted-foreground">
                    Review affected appointments and arrange new times
                    for patients.
                  </p>
                </div>
              </div>

              <span className="inline-flex shrink-0 items-center gap-2 text-sm font-semibold text-amber-700">
                Review queue
                <ArrowRight className="size-4 transition-transform group-hover:translate-x-1" />
              </span>
            </Link>
          )}

        {/* Quick actions */}
        {actions.length > 0 && (
          <section className="space-y-4">
            <div>
              <h2 className="text-xl font-bold tracking-tight">
                Quick actions
              </h2>
              <p className="mt-1 text-sm text-muted-foreground">
                Common tasks and shortcuts.
              </p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {actions.map(
                ({ label, description, href, icon: Icon }) => (
                  <Link
                    key={label}
                    href={href}
                    className="group flex items-center gap-4 rounded-2xl border bg-card p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:border-primary/40 hover:shadow-md"
                  >
                    <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                      <Icon className="size-5" aria-hidden />
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="font-semibold tracking-tight">
                        {label}
                      </p>
                      <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                        {description}
                      </p>
                    </div>

                    <ArrowRight className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 group-hover:text-primary" />
                  </Link>
                )
              )}
            </div>
          </section>
        )}

        {/* Appointment overview */}
        {canSeeAppointments && (
          <>
            <section className="space-y-4">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <h2 className="text-xl font-bold tracking-tight">
                    Today&apos;s overview
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Appointment activity for {dateLabel}.
                  </p>
                </div>

                <Link
                  href="/appointments"
                  className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
                >
                  All appointments
                  <ArrowRight className="size-4" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                <StatCard
                  label="Total appointments"
                  value={appointmentCount}
                  description="Appointments loaded for today"
                  icon={CalendarCheck}
                  tone="bg-primary/10 text-primary"
                />

                <StatCard
                  label="Booked"
                  value={count("BOOKED")}
                  description="Awaiting patient check-in"
                  icon={CalendarPlus}
                  tone="bg-sky-500/10 text-sky-600"
                />

                <StatCard
                  label="Checked in"
                  value={count("CHECKED_IN")}
                  description="Patients waiting or being attended"
                  icon={Clock}
                  tone="bg-amber-500/10 text-amber-600"
                />

                <StatCard
                  label="Completed"
                  value={count("COMPLETED")}
                  description="Visits completed today"
                  icon={CheckCircle2}
                  tone="bg-emerald-500/10 text-emerald-600"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <StatCard
                  label="Cancelled"
                  value={count("CANCELLED")}
                  description="Appointments cancelled today"
                  icon={UserX}
                  tone="bg-rose-500/10 text-rose-600"
                />

                <StatCard
                  label="No-show"
                  value={count("NO_SHOW")}
                  description="Appointments marked as no-show"
                  icon={Users}
                  tone="bg-muted text-muted-foreground"
                />
              </div>
            </section>

            {/* Today's appointments */}
            <section className="overflow-hidden rounded-2xl border bg-card shadow-sm">
              <div className="flex flex-col justify-between gap-3 border-b p-5 sm:flex-row sm:items-center">
                <div>
                  <h2 className="text-lg font-bold tracking-tight">
                    Today&apos;s appointments
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    Scheduled visits, ordered by appointment time.
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  {rows && (
                    <span className="rounded-full bg-muted px-3 py-1 text-xs font-semibold">
                      {rows.length} loaded
                    </span>
                  )}

                  <Link
                    href="/appointments"
                    className="text-sm font-semibold text-primary hover:underline"
                  >
                    View all
                  </Link>
                </div>
              </div>

              {error ? (
                <div className="p-5">
                  <ErrorAlert error={error} />
                </div>
              ) : !rows ? (
                <div className="divide-y">
                  {Array.from({ length: 4 }).map((_, index) => (
                    <div
                      key={index}
                      className="flex items-center gap-4 px-5 py-5"
                    >
                      <div className="h-4 w-14 animate-pulse rounded bg-muted" />
                      <div className="h-4 flex-1 animate-pulse rounded bg-muted" />
                      <div className="h-6 w-24 animate-pulse rounded-full bg-muted" />
                    </div>
                  ))}
                </div>
              ) : rows.length === 0 ? (
                <div className="flex flex-col items-center gap-3 px-5 py-16 text-center">
                  <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
                    <CalendarCheck className="size-7" />
                  </div>

                  <div>
                    <p className="font-semibold">
                      No appointments scheduled today
                    </p>
                    <p className="mt-1 text-sm text-muted-foreground">
                      New bookings for today will appear here.
                    </p>
                  </div>

                  {can(permissions, "APPOINTMENT_WRITE") && (
                    <Link
                      href="/appointments/new"
                      className="mt-2 inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground hover:opacity-90"
                    >
                      <CalendarPlus className="size-4" />
                      Book appointment
                    </Link>
                  )}
                </div>
              ) : (
                <>
                  {/* Mobile list */}
                  <div className="divide-y md:hidden">
                    {rows.map((row) => (
                      <div
                        key={row.appointmentId}
                        className="flex gap-4 px-4 py-4"
                      >
                        <div className="w-14 shrink-0">
                          <p className="font-semibold tabular-nums">
                            {row.appointmentTime.slice(0, 5)}
                          </p>
                        </div>

                        <div className="min-w-0 flex-1 space-y-1.5">
                          <div className="truncate font-semibold">
                            {canReadPatients ? (
                              <Link
                                href={`/patients/${row.patientId}`}
                                className="hover:text-primary hover:underline"
                              >
                                {row.patient?.fullName ??
                                  `Patient #${row.patientId}`}
                              </Link>
                            ) : (
                              row.patient?.fullName ??
                              `Patient #${row.patientId}`
                            )}
                          </div>

                          <p className="truncate text-sm text-muted-foreground">
                            {canReadDoctors ? (
                              <Link
                                href={`/doctors/${row.doctorId}`}
                                className="hover:text-primary hover:underline"
                              >
                                {row.doctor
                                  ? `Dr ${row.doctor.fullName}`
                                  : `Doctor #${row.doctorId}`}
                              </Link>
                            ) : (
                              row.doctor
                                ? `Dr ${row.doctor.fullName}`
                                : `Doctor #${row.doctorId}`
                            )}
                          </p>

                          <StatusBadge status={row.status} />
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Desktop table */}
                  <div className="hidden overflow-x-auto md:block">
                    <table className="w-full text-left text-sm">
                      <thead className="bg-muted/40 text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                        <tr>
                          <th className="px-5 py-3">Time</th>
                          <th className="px-5 py-3">Patient</th>
                          <th className="px-5 py-3">Doctor</th>
                          <th className="px-5 py-3">Status</th>
                          <th className="px-5 py-3 text-right">
                            Appointment
                          </th>
                        </tr>
                      </thead>

                      <tbody className="divide-y">
                        {rows.map((row) => (
                          <tr
                            key={row.appointmentId}
                            className="transition-colors hover:bg-muted/30"
                          >
                            <td className="whitespace-nowrap px-5 py-4 font-semibold tabular-nums">
                              {row.appointmentTime.slice(0, 5)}
                            </td>

                            <td className="min-w-[180px] px-5 py-4">
                              <p className="font-medium">
                                {canReadPatients ? (
                                  <Link
                                    href={`/patients/${row.patientId}`}
                                    className="hover:text-primary hover:underline"
                                  >
                                    {row.patient?.fullName ??
                                      `Patient #${row.patientId}`}
                                  </Link>
                                ) : (
                                  row.patient?.fullName ??
                                  `Patient #${row.patientId}`
                                )}
                              </p>

                              {row.patient && (
                                <p className="mt-1 font-mono text-xs text-muted-foreground">
                                  {row.patient.mrn}
                                </p>
                              )}
                            </td>

                            <td className="min-w-[180px] px-5 py-4">
                              <p className="font-medium">
                                {canReadDoctors ? (
                                  <Link
                                    href={`/doctors/${row.doctorId}`}
                                    className="hover:text-primary hover:underline"
                                  >
                                    {row.doctor
                                      ? `Dr ${row.doctor.fullName}`
                                      : `Doctor #${row.doctorId}`}
                                  </Link>
                                ) : (
                                  row.doctor
                                    ? `Dr ${row.doctor.fullName}`
                                    : `Doctor #${row.doctorId}`
                                )}
                              </p>

                              {row.doctor && (
                                <p className="mt-1 text-xs text-muted-foreground">
                                  {row.doctor.speciality}
                                </p>
                              )}
                            </td>

                            <td className="px-5 py-4">
                              <StatusBadge status={row.status} />
                            </td>

                            <td className="px-5 py-4 text-right">
                              <Link
                                href={`/appointments`}
                                className="text-sm font-semibold text-primary hover:underline"
                              >
                                View register
                              </Link>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </section>
          </>
        )}
      </div>
    </AppShell>
  );
}
