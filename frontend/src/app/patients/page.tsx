"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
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
import { api } from "@/lib/api";
import type { PageResponse, Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function PatientsPage() {
  // useSearchParams needs a Suspense boundary
  return (
    <Suspense>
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
  const [lastUrlQuery, setLastUrlQuery] = useState(urlQuery);

  // a search from the top bar changes the URL while this page stays mounted
  if (urlQuery !== lastUrlQuery) {
    setLastUrlQuery(urlQuery);
    setSearch(urlQuery);
    setQuery(urlQuery);
    setPage(0);
  }
  const [data, setData] = useState<PageResponse<Patient> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!session) return;
    let cancelled = false;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    const params = new URLSearchParams({ page: String(page), size: "10" });
    if (query) params.set("q", query);

    api<PageResponse<Patient>>(`/api/patients?${params.toString()}`)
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

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(0);
    setQuery(search.trim());
  }

  const canRegister = session.permissions.includes("PATIENT_WRITE");

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Patients</h1>
        {canRegister && (
          <Link href="/patients/new" className={buttonVariants()}>
            Register patient
          </Link>
        )}
      </div>

      <form onSubmit={submitSearch} className="flex gap-2">
        <Input
          placeholder="Search by name, MRN or phone"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>MRN</TableHead>
              <TableHead>Name</TableHead>
              <TableHead>Age</TableHead>
              <TableHead>Gender</TableHead>
              <TableHead>Phone</TableHead>
              <TableHead>National ID</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.content.map((patient) => (
              <TableRow key={patient.patientId}>
                <TableCell className="font-mono">{patient.mrn}</TableCell>
                <TableCell className="font-medium">
                  <Link href={`/patients/${patient.patientId}`} className="hover:underline">
                    {patient.fullName}
                  </Link>
                </TableCell>
                <TableCell>{patient.age}</TableCell>
                <TableCell>
                  <Badge variant="secondary">{patient.gender}</Badge>
                </TableCell>
                <TableCell>{patient.phone}</TableCell>
                <TableCell>{patient.nationalId}</TableCell>
              </TableRow>
            ))}
            {data && data.content.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  No patients found
                </TableCell>
              </TableRow>
            )}
            {!data && loading && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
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
            disabled={page === 0 || loading}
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
            disabled={page + 1 >= data.totalPages || loading}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </AppShell>
  );
}
