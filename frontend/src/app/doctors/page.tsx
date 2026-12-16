"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowUpRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Stethoscope,
  UserRoundPlus,
  Users,
  X,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { RegisterDoctorDialog } from "@/components/register-doctor-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Doctor, PageResponse } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 20;

export default function DoctorsPage() {
  const session = useSession();

  if (!session) return null;

  return <DoctorsList session={session} />;
}

function DoctorsList({ session }: { session: Session }) {
  const router = useRouter();

  const [search, setSearch] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [page, setPage] = useState(0);
  const [data, setData] = useState<PageResponse<Doctor> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(true);
  const [registerOpen, setRegisterOpen] = useState(false);

  const canRegister = session.permissions.includes("DOCTOR_WRITE");

  useEffect(() => {
    let cancelled = false;

    async function loadDoctors() {
      setLoading(true);
      setError(null);

      const params = new URLSearchParams({
        page: String(page),
        size: String(PAGE_SIZE),
      });

      if (speciality) params.set("speciality", speciality);

      try {
        const result = await api<PageResponse<Doctor>>(
          `/api/doctors?${params.toString()}`,
        );

        if (!cancelled) setData(result);
      } catch (e) {
        if (!cancelled) setError(e);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void loadDoctors();

    return () => {
      cancelled = true;
    };
  }, [page, speciality]);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setSpeciality(search.trim());
  }

  function clearSearch() {
    setSearch("");
    setSpeciality("");
    setPage(0);
  }

  const doctors = data?.content ?? [];
  const totalDoctors = data?.totalElements ?? 0;
  const firstResult = totalDoctors === 0 ? 0 : page * PAGE_SIZE + 1;
  const lastResult = Math.min((page + 1) * PAGE_SIZE, totalDoctors);

  return (
    <AppShell session={session}>
      <div className="mx-auto w-full max-w-7xl space-y-7">
        {/* Page heading */}
        <header className="flex flex-col justify-between gap-5 sm:flex-row sm:items-end">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-700">
              <Stethoscope className="size-3.5" aria-hidden />
              Hospital directory
            </div>

            <div>
              <h1 className="text-3xl font-semibold tracking-tight text-slate-950">
                Doctors
              </h1>
              <p className="mt-1.5 text-sm text-slate-500">
                Manage your medical team and view doctor profiles.
              </p>
            </div>
          </div>

          {canRegister && (
            <Button
              onClick={() => setRegisterOpen(true)}
              className="h-10 shadow-sm"
            >
              <UserRoundPlus className="mr-2 size-4" aria-hidden />
              Register doctor
            </Button>
          )}
        </header>

        {/* Overview */}
        <section className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Registered doctors
              </p>
              <span className="grid size-9 place-items-center rounded-lg bg-teal-50 text-teal-700">
                <Users className="size-4" aria-hidden />
              </span>
            </div>

            <div className="mt-3 flex items-baseline gap-2">
              <span className="text-3xl font-semibold tracking-tight text-slate-950 tabular-nums">
                {data ? totalDoctors : "—"}
              </span>
              <span className="text-sm text-slate-500">
                {totalDoctors === 1 ? "doctor" : "doctors"}
              </span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Across the hospital directory
            </p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <p className="text-sm font-medium text-slate-500">
                Current view
              </p>
              <span className="grid size-9 place-items-center rounded-lg bg-blue-50 text-blue-700">
                <Stethoscope className="size-4" aria-hidden />
              </span>
            </div>

            <div className="mt-3 text-3xl font-semibold tracking-tight text-slate-950 tabular-nums">
              {doctors.length}
            </div>
            <p className="mt-1 text-xs text-slate-400">
              {speciality
                ? `Matching ${speciality}`
                : `Doctors on this page · ${PAGE_SIZE} per page`}
            </p>
          </div>
        </section>

        {/* Directory */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
          <div className="space-y-4 border-b border-slate-100 p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-semibold text-slate-950">
                  Doctor directory
                </h2>
                <p className="mt-1 text-sm text-slate-500">
                  Find doctors by their medical speciality.
                </p>
              </div>

              {data && (
                <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">
                  {totalDoctors} total
                </span>
              )}
            </div>

            <form
              onSubmit={submitSearch}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400"
                  aria-hidden
                />
                <Input
                  className="h-10 border-slate-200 bg-slate-50 pl-9 focus-visible:bg-white"
                  placeholder="Search speciality, e.g. Cardiology"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </div>

              <Button type="submit" className="h-10 sm:min-w-24">
                Search
              </Button>

              {(search || speciality) && (
                <Button
                  type="button"
                  variant="outline"
                  className="h-10"
                  onClick={clearSearch}
                >
                  <X className="mr-1.5 size-4" aria-hidden />
                  Clear
                </Button>
              )}
            </form>

            {speciality && (
              <div className="flex items-center gap-2 text-xs text-slate-500">
                <span>Active filter</span>
                <span className="rounded-full border border-teal-100 bg-teal-50 px-2.5 py-1 font-medium text-teal-800">
                  {speciality}
                </span>
              </div>
            )}
          </div>

          {error ? (
            <div className="p-5">
              <ErrorAlert error={error} />
            </div>
          ) : loading && !data ? (
            <div className="space-y-5 p-5" aria-busy="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center gap-3">
                  <div className="size-10 animate-pulse rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-3.5 w-36 animate-pulse rounded bg-slate-100" />
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
                  </div>
                  <div className="h-5 w-16 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-16 text-center">
              <span className="grid size-12 place-items-center rounded-xl bg-slate-100 text-slate-500">
                <Stethoscope className="size-6" aria-hidden />
              </span>

              <h3 className="mt-4 font-semibold text-slate-900">
                {speciality
                  ? "No matching doctors"
                  : "No doctors registered"}
              </h3>

              <p className="mt-1 max-w-sm text-sm leading-6 text-slate-500">
                {speciality
                  ? `We couldn't find doctors matching "${speciality}". Try another speciality.`
                  : "Registered doctors will appear here once they have been added to the directory."}
              </p>

              {speciality ? (
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={clearSearch}
                >
                  Clear filter
                </Button>
              ) : canRegister ? (
                <Button
                  className="mt-4"
                  onClick={() => setRegisterOpen(true)}
                >
                  <UserRoundPlus className="mr-2 size-4" aria-hidden />
                  Register doctor
                </Button>
              ) : null}
            </div>
          ) : (
            <>
              {/* Desktop table */}
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-100 bg-slate-50/80 text-left text-xs font-medium uppercase tracking-wide text-slate-500">
                      <th className="px-5 py-3.5">Doctor</th>
                      <th className="px-4 py-3.5">Employee ID</th>
                      <th className="px-4 py-3.5">Speciality</th>
                      <th className="px-4 py-3.5 text-right">Consultation fee</th>
                      <th className="px-4 py-3.5">Status</th>
                      <th className="px-5 py-3.5 text-right"> </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y divide-slate-100">
                    {doctors.map((doctor) => (
                      <tr
                        key={doctor.doctorId}
                        className="transition-colors hover:bg-slate-50/70"
                      >
                        <td className="px-5 py-4">
                          <div className="flex min-w-48 items-center gap-3">
                            <DoctorAvatar name={doctor.fullName} />
                            <div className="min-w-0">
                              <Link
                                href={`/doctors/${doctor.doctorId}`}
                                className="font-medium text-slate-900 hover:text-teal-700"
                              >
                                {doctor.fullName}
                              </Link>
                              <p className="mt-0.5 text-xs text-slate-400">
                                Doctor #{doctor.doctorId}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-4 py-4 font-mono text-xs text-slate-600">
                          {doctor.employeeId}
                        </td>

                        <td className="px-4 py-4">
                          <span className="inline-flex rounded-md bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {doctor.speciality}
                          </span>
                        </td>

                        <td className="px-4 py-4 text-right font-medium tabular-nums text-slate-800">
                          {money(doctor.consultationFee)}
                        </td>

                        <td className="px-4 py-4">
                          <StatusBadge status={doctor.staffStatus} />
                        </td>

                        <td className="px-5 py-4 text-right">
                          <Link
                            href={`/doctors/${doctor.doctorId}`}
                            aria-label={`View ${doctor.fullName}`}
                            className="inline-flex size-8 items-center justify-center rounded-lg text-slate-400 transition hover:bg-teal-50 hover:text-teal-700"
                          >
                            <ArrowUpRight className="size-4" aria-hidden />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile cards */}
              <div className="divide-y divide-slate-100 md:hidden">
                {doctors.map((doctor) => (
                  <div
                    key={doctor.doctorId}
                    className="flex items-start gap-3 p-4"
                  >
                    <DoctorAvatar name={doctor.fullName} />

                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/doctors/${doctor.doctorId}`}
                        className="font-medium text-slate-900 hover:text-teal-700"
                      >
                        {doctor.fullName}
                      </Link>

                      <p className="mt-1 text-xs text-slate-500">
                        {doctor.speciality} · {doctor.employeeId}
                      </p>

                      <div className="mt-2 flex flex-wrap items-center gap-2">
                        <StatusBadge status={doctor.staffStatus} />
                        <span className="text-xs font-medium text-slate-700">
                          {money(doctor.consultationFee)}
                        </span>
                      </div>
                    </div>

                    <Link
                      href={`/doctors/${doctor.doctorId}`}
                      aria-label={`View ${doctor.fullName}`}
                      className="grid size-8 shrink-0 place-items-center rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                    >
                      <ArrowUpRight className="size-4" aria-hidden />
                    </Link>
                  </div>
                ))}
              </div>

              {loading && (
                <p className="border-t border-slate-100 px-5 py-2.5 text-xs text-slate-400">
                  Updating results...
                </p>
              )}
            </>
          )}
        </section>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-slate-500">
              Showing{" "}
              <span className="font-medium text-slate-900">
                {firstResult}–{lastResult}
              </span>{" "}
              of{" "}
              <span className="font-medium text-slate-900">
                {totalDoctors}
              </span>{" "}
              doctors
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0 || loading}
                onClick={() => setPage((current) => current - 1)}
              >
                <ChevronLeft className="mr-1 size-4" aria-hidden />
                Previous
              </Button>

              <span className="min-w-24 text-center text-xs font-medium text-slate-500">
                Page {data.page + 1} of {data.totalPages}
              </span>

              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= data.totalPages || loading}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
                <ChevronRight className="ml-1 size-4" aria-hidden />
              </Button>
            </div>
          </div>
        )}
      </div>

      {canRegister && (
        <RegisterDoctorDialog
          open={registerOpen}
          onOpenChange={setRegisterOpen}
          canReadStaff={session.permissions.includes("STAFF_READ")}
          canWriteStaff={session.permissions.includes("STAFF_WRITE")}
          onRegistered={(doctor) => router.push(`/doctors/${doctor.doctorId}`)}
        />
      )}
    </AppShell>
  );
}

function DoctorAvatar({ name }: { name: string }) {
  const initials = name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();

  return (
    <span className="grid size-10 shrink-0 place-items-center rounded-full border border-teal-100 bg-teal-50 text-xs font-semibold text-teal-800">
      {initials}
    </span>
  );
}
