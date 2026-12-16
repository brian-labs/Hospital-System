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
import type { Appointment, Doctor, PageResponse, Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";
import { cn } from "@/lib/utils";

type QueueRow = Appointment & { patient?: Patient; doctor?: Doctor };

type QuickAction = {
  label: string;
  description: string;
  href: string;
  icon: LucideIcon;
  permission: string;
  soon?: boolean;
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
    description: "Search by name, MRN or phone",
    href: "/patients",
    icon: Search,
    permission: "PATIENT_READ",
  },
  {
    label: "Book appointment",
    description: "Pick a doctor and a free slot",
    href: "/appointments/new",
    icon: CalendarPlus,
    permission: "APPOINTMENT_WRITE",
  },
  {
    label: "Take payment",
    description: "Bill a visit and record payment",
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
  icon: Icon,
  tone,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-xs sm:p-5">
      <div className="flex items-start justify-between gap-2">
        <p className="text-sm font-medium text-slate-600 sm:text-[0.9375rem]">
          {label}
        </p>
        <span
          className={cn(
            "grid size-9 shrink-0 place-items-center rounded-lg",
            tone,
          )}
        >
          <Icon className="size-[1.125rem]" aria-hidden />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold sm:mt-3 sm:text-3xl tracking-tight text-slate-900 tabular-nums">
        {value}
      </p>
    </div>
  );
}

export default function DashboardPage() {
  const session = useSession();
  const perms = session?.permissions ?? [];
  const canSeeAppointments = can(perms, "APPOINTMENT_READ");
  const [appointments, setAppointments] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [needReschedule, setNeedReschedule] = useState<number | null>(null);
  const canReschedule = can(perms, "APPOINTMENT_RESCHEDULE");

  useEffect(() => {
    if (!session || !canReschedule) return;
    let cancelled = false;
    api<PageResponse<Appointment>>("/api/appointments/reschedule-required?size=1")
      .then((page) => {
        if (!cancelled) setNeedReschedule(page.totalElements);
      })
      .catch(() => {
        // the notice is optional
      });
    return () => {
      cancelled = true;
    };
  }, [session, canReschedule]);

  useEffect(() => {
    if (!session || !canSeeAppointments) return;
    let cancelled = false;
    api<PageResponse<Appointment>>(`/api/appointments?date=${todayIso()}&size=100`)
      .then((page) => {
        if (cancelled) return;
        setAppointments(
          [...page.content].sort((a, b) => a.appointmentTime.localeCompare(b.appointmentTime)),
        );
        setError(null);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [session, canSeeAppointments]);

  // the appointment API returns ids only, so names come from the shared lookups
  const { doctors } = useDoctors(canSeeAppointments && can(perms, "DOCTOR_READ"));
  const patients = usePatientLookup(
    appointments?.map((a) => a.patientId) ?? [],
    canSeeAppointments && can(perms, "PATIENT_READ"),
  );
  const rows: QueueRow[] | null =
    appointments?.map((a) => ({
      ...a,
      patient: patients[a.patientId] ?? undefined,
      doctor: doctors.find((d) => d.doctorId === a.doctorId),
    })) ?? null;

  if (!session) return null;

  const now = new Date();
  const dateLabel = now.toLocaleDateString(undefined, {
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
  const displayName = firstName.charAt(0).toUpperCase() + firstName.slice(1);

  const count = (...states: Appointment["status"][]) =>
    rows?.filter((r) => states.includes(r.status)).length ?? "–";
  const actions = quickActions.filter((a) =>
    can(session.permissions, a.permission),
  );

  return (
    <AppShell session={session}>
      {/* Heading */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[0.9375rem] font-medium text-teal-700">
            {dateLabel}
          </p>
          <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
            {greeting(now.getHours())}, {displayName}
          </h1>
          <p className="mt-1 text-base text-slate-600">
            Signed in as {roleLabel(session.permissions)}. Here&apos;s
            what&apos;s happening today.
          </p>
        </div>
      </div>

 
      {needReschedule !== null && needReschedule > 0 && (
        <Link
          href="/appointments?filter=needs-reschedule"
          className="flex items-center justify-between gap-3 rounded-xl border border-orange-600/30 bg-orange-50 px-5 py-3 text-orange-900"
        >
          <span className="font-medium">
            {needReschedule} {needReschedule === 1 ? "patient needs" : "patients need"} a new
            appointment time
          </span>
          <span className="flex items-center gap-1 text-sm font-semibold">
            Review <ArrowRight className="size-4" aria-hidden />
          </span>
        </Link>
     )}


      {/* Quick actions */}
      {actions.length > 0 && (
        <section aria-labelledby="quick-actions">
          <h2 id="quick-actions" className="sr-only">
            Quick actions
          </h2>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {actions.map(({ label, description, href, icon: Icon, soon }) => {
              const content = (
                <>
                  <span
                    className={cn(
                      "grid size-11 shrink-0 place-items-center rounded-xl",
                      soon
                        ? "bg-slate-100 text-slate-400"
                        : "bg-teal-50 text-teal-700",
                    )}
                  >
                    <Icon className="size-5" aria-hidden />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2 text-base font-semibold text-slate-900">
                      {label}
                      {soon && (
                        <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-slate-500">
                          Soon
                        </span>
                      )}
                    </span>
                    <span className="block text-sm text-slate-600">
                      {description}
                    </span>
                  </span>
                </>
              );
              const box =
                "flex items-center gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-xs transition";
              return soon ? (
                <div
                  key={label}
                  aria-disabled
                  className={cn(box, "opacity-70")}
                >
                  {content}
                </div>
              ) : (
                <Link
                  key={label}
                  href={href}
                  className={cn(
                    box,
                    "group hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-md",
                  )}
                >
                  {content}
                  <ArrowRight
                    className="size-4 text-slate-300 transition group-hover:translate-x-0.5 group-hover:text-teal-600"
                    aria-hidden
                  />
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {canSeeAppointments && (
        <>
          {/* Today at a glance */}
          <section aria-labelledby="today-stats" className="space-y-3">
            <h2
              id="today-stats"
              className="text-lg font-semibold text-slate-900"
            >
              Today at a glance
            </h2>
            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
              <StatCard
                label="Booked"
                value={count("BOOKED")}
                icon={CalendarCheck}
                tone="bg-sky-50 text-sky-700"
              />
              <StatCard
                label="Waiting (checked in)"
                value={count("CHECKED_IN")}
                icon={Clock}
                tone="bg-amber-50 text-amber-700"
              />
              <StatCard
                label="Completed"
                value={count("COMPLETED")}
                icon={CheckCircle2}
                tone="bg-emerald-50 text-emerald-700"
              />
              <StatCard
                label="Cancelled / no-show"
                value={count("CANCELLED", "NO_SHOW")}
                icon={UserX}
                tone="bg-rose-50 text-rose-700"
              />
            </div>
          </section>

          {/* Today's queue */}
          <section
            aria-labelledby="today-queue"
            className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div>
                <h2
                  id="today-queue"
                  className="text-lg font-semibold text-slate-900"
                >
                  Today&apos;s appointments
                </h2>
                <p className="text-sm text-slate-600">
                  In order of appointment time
                </p>
              </div>
            </div>

            {error ? (
              <div className="p-5">
                <ErrorAlert error={error} />
              </div>
            ) : !rows ? (
              <ul className="divide-y divide-slate-100" aria-busy>
                {Array.from({ length: 4 }).map((_, i) => (
                  <li key={i} className="flex items-center gap-4 px-5 py-4">
                    <span className="h-4 w-14 animate-pulse rounded bg-slate-100" />
                    <span className="h-4 flex-1 animate-pulse rounded bg-slate-100" />
                    <span className="h-6 w-24 animate-pulse rounded-full bg-slate-100" />
                  </li>
                ))}
              </ul>
            ) : rows.length === 0 ? (
              <div className="flex flex-col items-center gap-2 px-5 py-14 text-center">
                <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-400">
                  <CalendarCheck className="size-6" aria-hidden />
                </span>
                <p className="text-base font-medium text-slate-900">
                  No appointments today
                </p>
                <p className="text-sm text-slate-600">
                  New bookings for today will show up here.
                </p>
              </div>
            ) : (
              <>
                <ul className="divide-y divide-slate-100 md:hidden">
                  {rows.map((row) => (
                    <li
                      key={row.appointmentId}
                      className="flex gap-4 px-4 py-3.5"
                    >
                      <span className="w-12 shrink-0 pt-0.5 font-semibold text-slate-900 tabular-nums">
                        {row.appointmentTime.slice(0, 5)}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-medium text-slate-900">
                          {row.patient?.fullName ?? `Patient #${row.patientId}`}
                        </span>
                        <span className="block truncate text-sm text-slate-600">
                          {row.doctor
                            ? `Dr ${row.doctor.fullName}`
                            : `Doctor #${row.doctorId}`}
                        </span>
                        <span className="mt-1.5 block">
                          <StatusBadge status={row.status} />
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full text-left text-[0.9375rem]">
                    <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wider text-slate-500">
                      <tr>
                        <th scope="col" className="px-5 py-3">
                          Time
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Patient
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Doctor
                        </th>
                        <th scope="col" className="px-5 py-3">
                          Status
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {rows.map((row) => (
                        <tr
                          key={row.appointmentId}
                          className="hover:bg-slate-50/70"
                        >
                          <td className="whitespace-nowrap px-5 py-3.5 font-medium text-slate-900 tabular-nums">
                            {row.appointmentTime.slice(0, 5)}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="block font-medium text-slate-900">
                              {row.patient?.fullName ??
                                `Patient #${row.patientId}`}
                            </span>
                            {row.patient && (
                              <span className="block font-mono text-xs text-slate-500">
                                {row.patient.mrn}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <span className="block text-slate-900">
                              {row.doctor
                                ? `Dr ${row.doctor.fullName}`
                                : `Doctor #${row.doctorId}`}
                            </span>
                            {row.doctor && (
                              <span className="block text-xs text-slate-500">
                                {row.doctor.speciality}
                              </span>
                            )}
                          </td>
                          <td className="px-5 py-3.5">
                            <StatusBadge status={row.status} />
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
    </AppShell>
  );
}
