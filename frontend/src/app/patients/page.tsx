"use client";

import {
  ChevronLeft,
  ChevronRight,
  Search,
  Users,
  UserPlus,
  Phone,
  IdCard,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useState,
  type FormEvent,
} from "react";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import type { PageResponse, Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 10;

export default function PatientsPage() {
  return (
    <Suspense fallback={null}>
      <PatientsList />
    </Suspense>
  );
}

function PatientsList() {
  const session = useSession();
  const urlQuery = useSearchParams().get("q") ?? "";

  const [search, setSearch] = useState(urlQuery);
  const [query, setQuery] = useState(urlQuery);
  const [page, setPage] = useState(0);

  const [data, setData] = useState<PageResponse<Patient> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect */
    setSearch(urlQuery);
    setQuery(urlQuery);
    setPage(0);
    /* eslint-enable react-hooks/set-state-in-effect */
  }, [urlQuery]);

  useEffect(() => {
    if (!session) return;

    let cancelled = false;

    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);

    const params = new URLSearchParams({
      page: String(page),
      size: String(PAGE_SIZE),
    });

    if (query) params.set("q", query);

    api<PageResponse<Patient>>(
      `/api/patients?${params.toString()}`,
    )
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [session, page, query]);

  if (!session) return null;

  const canRegister = session.permissions.includes("PATIENT_WRITE");

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(0);
    setQuery(search.trim());
  }

  function clearSearch() {
    setSearch("");
    setQuery("");
    setPage(0);
  }

  const patients = data?.content ?? [];
  const hasResults = patients.length > 0;
  const totalPages = data?.totalPages ?? 0;

  const firstResult =
    hasResults && data ? data.page * PAGE_SIZE + 1 : 0;

  const lastResult =
    hasResults && data
      ? firstResult + patients.length - 1
      : 0;

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        {/* Page heading */}
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="flex items-center gap-2">
              <div className="grid size-10 place-items-center rounded-xl bg-teal-50 text-teal-700">
                <Users className="size-5" aria-hidden />
              </div>

              <div>
                <h1 className="text-2xl font-semibold tracking-tight">
                  Patients
                </h1>
                <p className="text-sm text-muted-foreground">
                  Manage patient records and contact information.
                </p>
              </div>
            </div>
          </div>

          {canRegister && (
            <Link
              href="/patients/new"
              className={buttonVariants()}
            >
              <UserPlus className="mr-2 size-4" aria-hidden />
              Register patient
            </Link>
          )}
        </div>

        {/* Search */}
        <Card className="bg-background">
          <CardContent className="p-4 sm:p-5">
            <form
              onSubmit={submitSearch}
              className="flex flex-col gap-3 sm:flex-row"
            >
              <div className="relative flex-1">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
                  aria-hidden
                />

                <Input
                  placeholder="Search by name, MRN or phone..."
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  className="pl-9"
                  aria-label="Search patients"
                />
              </div>

              <div className="flex gap-2">
                <Button type="submit" disabled={loading}>
                  <Search className="mr-2 size-4" aria-hidden />
                  Search
                </Button>

                {query && (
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
          </CardContent>
        </Card>

        <ErrorAlert error={error} />

        {/* Patient directory */}
        <Card className="overflow-hidden bg-background">
          <div className="flex flex-col gap-2 border-b px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div>
              <h2 className="font-semibold">Patient directory</h2>
              <p className="text-sm text-muted-foreground">
                {query
                  ? `Search results for "${query}"`
                  : "Registered patients"}
              </p>
            </div>

            {data && (
              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Users className="size-4" aria-hidden />
                <span>
                  {hasResults
                    ? `${firstResult}–${lastResult} on this page`
                    : "No records on this page"}
                </span>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow className="bg-muted/30 hover:bg-muted/30">
                  <TableHead className="pl-6">Patient</TableHead>
                  <TableHead>MRN</TableHead>
                  <TableHead>Age</TableHead>
                  <TableHead>Gender</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>National ID</TableHead>
                  <TableHead className="pr-6 text-right">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>

              <TableBody>
                {patients.map((patient) => (
                  <TableRow
                    key={patient.patientId}
                    className="group"
                  >
                    <TableCell className="pl-6">
                      <div className="flex min-w-44 items-center gap-3">
                        <div className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-50 text-sm font-semibold text-teal-800">
                          {patient.fullName
                            .split(" ")
                            .filter(Boolean)
                            .slice(0, 2)
                            .map((part) => part[0])
                            .join("")
                            .toUpperCase()}
                        </div>

                        <Link
                          href={`/patients/${patient.patientId}`}
                          className="font-medium transition-colors hover:text-primary hover:underline"
                        >
                          {patient.fullName}
                        </Link>
                      </div>
                    </TableCell>

                    <TableCell>
                      <span className="font-mono text-sm text-muted-foreground">
                        {patient.mrn}
                      </span>
                    </TableCell>

                    <TableCell>{patient.age}</TableCell>

                    <TableCell>
                      <Badge variant="secondary">
                        {patient.gender.charAt(0) +
                          patient.gender.slice(1).toLowerCase()}
                      </Badge>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2 whitespace-nowrap text-sm">
                        <Phone
                          className="size-3.5 text-muted-foreground"
                          aria-hidden
                        />
                        {patient.phone}
                      </div>
                    </TableCell>

                    <TableCell>
                      <div className="flex items-center gap-2 whitespace-nowrap text-sm text-muted-foreground">
                        <IdCard
                          className="size-3.5"
                          aria-hidden
                        />
                        {patient.nationalId}
                      </div>
                    </TableCell>

                    <TableCell className="pr-6 text-right">
                      <Link
                        href={`/patients/${patient.patientId}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        View record
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}

                {!hasResults && !loading && !error && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-48 text-center"
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div className="grid size-11 place-items-center rounded-full bg-muted">
                          <Users
                            className="size-5 text-muted-foreground"
                            aria-hidden
                          />
                        </div>

                        <p className="font-medium">
                          {query
                            ? "No matching patients"
                            : "No patients registered"}
                        </p>

                        <p className="text-sm text-muted-foreground">
                          {query
                            ? "Try another name, MRN or phone number."
                            : "Registered patients will appear here."}
                        </p>
                      </div>
                    </TableCell>
                  </TableRow>
                )}

                {loading && !data && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-32 text-center text-sm text-muted-foreground"
                    >
                      Loading patients...
                    </TableCell>
                  </TableRow>
                )}

                {Boolean(error) && !data && (
                  <TableRow>
                    <TableCell
                      colSpan={7}
                      className="h-20 text-center text-sm text-muted-foreground"
                    >
                      Patient records could not be loaded.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>

          {/* Pagination */}
          {data && totalPages > 0 && (
            <div className="flex flex-col gap-3 border-t px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-6">
              <p className="text-sm text-muted-foreground">
                Page {data.page + 1} of {totalPages}
              </p>

              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page === 0 || loading}
                  onClick={() => setPage((current) => current - 1)}
                >
                  <ChevronLeft className="mr-1 size-4" aria-hidden />
                  Previous
                </Button>

                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page + 1 >= totalPages || loading}
                  onClick={() => setPage((current) => current + 1)}
                >
                  Next
                  <ChevronRight className="ml-1 size-4" aria-hidden />
                </Button>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppShell>
  );
}
