"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Search,
  Stethoscope,
  UserRoundPlus,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { RegisterDoctorDialog } from "@/components/register-doctor-dialog";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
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

      if (speciality) {
        params.set("speciality", speciality);
      }

      try {
        const result = await api<PageResponse<Doctor>>(
          `/api/doctors?${params.toString()}`,
        );

        if (!cancelled) {
          setData(result);
        }
      } catch (e) {
        if (!cancelled) {
          setError(e);
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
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
      <div className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-medium text-teal-700">
              <Stethoscope className="size-4" aria-hidden />
              Hospital directory
            </div>

            <h1 className="mt-1 text-3xl font-semibold tracking-tight text-slate-900">
              Doctors
            </h1>

            <p className="mt-1 text-sm text-slate-600">
              View doctors, their specialities and consultation fees.
            </p>
          </div>

          {canRegister && (
            <Button onClick={() => setRegisterOpen(true)}>
              <UserRoundPlus className="mr-2 size-4" aria-hidden />
              Register doctor
            </Button>
          )}
        </div>

        <Card className="space-y-4 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-semibold text-slate-900">
                Doctor directory
              </h2>
              <p className="text-sm text-muted-foreground">
                Search by medical speciality.
              </p>
            </div>

            {data && (
              <span className="text-sm text-muted-foreground">
                {totalDoctors} {totalDoctors === 1 ? "doctor" : "doctors"}
              </span>
            )}
          </div>

          <form
            onSubmit={submitSearch}
            className="flex flex-col gap-2 sm:flex-row"
          >
            <div className="relative flex-1">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                aria-hidden
              />
              <Input
                className="pl-9"
                placeholder="Filter by speciality, e.g. Cardiology"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </div>

            <div className="flex gap-2">
              <Button type="submit">
                Search
              </Button>

              {(search || speciality) && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={clearSearch}
                >
                  Clear
                </Button>
              )}
            </div>
          </form>

          {speciality && (
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="text-muted-foreground">Filtered by:</span>
              <span className="rounded-full border bg-slate-50 px-3 py-1 font-medium text-slate-700">
                {speciality}
              </span>
            </div>
          )}
        </Card>

        <section
          aria-label="Doctors list"
          className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
        >
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
            <div>
              <h2 className="font-semibold text-slate-900">
                Registered doctors
              </h2>
              <p className="text-sm text-muted-foreground">
                Doctor profiles and consultation information.
              </p>
            </div>
          </div>

          {error ? (
            <div className="p-5">
              <ErrorAlert error={error} />
            </div>
          ) : loading && !data ? (
            <div className="space-y-4 p-5" aria-busy="true">
              {Array.from({ length: 5 }).map((_, index) => (
                <div key={index} className="flex items-center gap-4">
                  <div className="size-10 animate-pulse rounded-full bg-slate-100" />
                  <div className="flex-1 space-y-2">
                    <div className="h-4 w-40 animate-pulse rounded bg-slate-100" />
                    <div className="h-3 w-24 animate-pulse rounded bg-slate-100" />
                  </div>
                  <div className="h-6 w-20 animate-pulse rounded bg-slate-100" />
                </div>
              ))}
            </div>
          ) : doctors.length === 0 ? (
            <div className="flex flex-col items-center px-5 py-14 text-center">
              <span className="grid size-12 place-items-center rounded-full bg-slate-100 text-slate-500">
                <Stethoscope className="size-6" aria-hidden />
              </span>

              <h3 className="mt-4 font-semibold text-slate-900">
                {speciality
                  ? "No matching doctors"
                  : "No doctors registered yet"}
              </h3>

              <p className="mt-1 max-w-sm text-sm text-muted-foreground">
                {speciality
                  ? `No doctors were found for "${speciality}". Try another speciality.`
                  : "Doctors added to the hospital directory will appear here."}
              </p>

              {speciality && (
                <Button
                  variant="outline"
                  className="mt-4"
                  onClick={clearSearch}
                >
                  Clear filter
                </Button>
              )}

              {!speciality && canRegister && (
                <Button
                  className="mt-4"
                  onClick={() => setRegisterOpen(true)}
                >
                  <UserRoundPlus className="mr-2 size-4" aria-hidden />
                  Register first doctor
                </Button>
              )}
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow className="bg-slate-50 hover:bg-slate-50">
                      <TableHead>Doctor</TableHead>
                      <TableHead>Employee ID</TableHead>
                      <TableHead>Speciality</TableHead>
                      <TableHead className="text-right">
                        Consultation fee
                      </TableHead>
                      <TableHead>Status</TableHead>
                      <TableHead className="text-right">Profile</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {doctors.map((doctor) => (
                      <TableRow key={doctor.doctorId}>
                        <TableCell>
                          <div className="flex min-w-44 items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-full bg-teal-50 font-semibold text-teal-700">
                              {doctor.fullName
                                .split(" ")
                                .filter(Boolean)
                                .slice(0, 2)
                                .map((part) => part[0])
                                .join("")
                                .toUpperCase()}
                            </span>

                            <div className="min-w-0">
                              <Link
                                href={`/doctors/${doctor.doctorId}`}
                                className="font-medium text-slate-900 hover:text-teal-700 hover:underline"
                              >
                                {doctor.fullName}
                              </Link>
                              <p className="text-xs text-muted-foreground">
                                Doctor #{doctor.doctorId}
                              </p>
                            </div>
                          </div>
                        </TableCell>

                        <TableCell className="font-mono text-sm">
                          {doctor.employeeId}
                        </TableCell>

                        <TableCell>
                          <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-700">
                            {doctor.speciality}
                          </span>
                        </TableCell>

                        <TableCell className="text-right font-medium tabular-nums">
                          {money(doctor.consultationFee)}
                        </TableCell>

                        <TableCell>
                          <StatusBadge status={doctor.staffStatus} />
                        </TableCell>

                        <TableCell className="text-right">
                          <Link
                            href={`/doctors/${doctor.doctorId}`}
                            className="inline-flex items-center gap-1 text-sm font-medium text-teal-700 hover:text-teal-900 hover:underline"
                          >
                            View
                            <ArrowRight className="size-3.5" aria-hidden />
                          </Link>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>

              {loading && (
                <p className="border-t px-5 py-2 text-xs text-muted-foreground">
                  Updating results...
                </p>
              )}
            </>
          )}
        </section>

        {data && data.totalPages > 1 && (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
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

              <span className="min-w-24 text-center text-sm text-muted-foreground">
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
