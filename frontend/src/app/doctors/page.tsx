"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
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
  const [registerOpen, setRegisterOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), size: "20" });
    if (speciality) params.set("speciality", speciality);

    api<PageResponse<Doctor>>(`/api/doctors?${params.toString()}`)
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
  }, [page, speciality]);

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    setPage(0);
    setSpeciality(search.trim());
  }

  const canRegister = session.permissions.includes("DOCTOR_WRITE");

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Doctors</h1>
        {canRegister && <Button onClick={() => setRegisterOpen(true)}>Register doctor</Button>}
      </div>

      <form onSubmit={submitSearch} className="flex gap-2">
        <Input
          placeholder="Filter by speciality"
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
              <TableHead>Doctor</TableHead>
              <TableHead>Employee ID</TableHead>
              <TableHead>Speciality</TableHead>
              <TableHead className="text-right">Consultation fee</TableHead>
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.content.map((doctor) => (
              <TableRow key={doctor.doctorId}>
                <TableCell className="font-medium">
                  <Link href={`/doctors/${doctor.doctorId}`} className="hover:underline">
                    {doctor.fullName}
                  </Link>
                </TableCell>
                <TableCell className="font-mono">{doctor.employeeId}</TableCell>
                <TableCell>{doctor.speciality}</TableCell>
                <TableCell className="text-right">{money(doctor.consultationFee)}</TableCell>
                <TableCell>
                  <StatusBadge status={doctor.staffStatus} />
                </TableCell>
              </TableRow>
            ))}
            {data && data.content.length === 0 && (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
                  {speciality
                    ? `No doctors match "${speciality}"`
                    : canRegister
                      ? "No doctors yet. Use Register doctor to add one."
                      : "No doctors found"}
                </TableCell>
              </TableRow>
            )}
            {!data && !error && (
              <TableRow>
                <TableCell colSpan={5} className="text-muted-foreground">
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

      {canRegister && (
        <RegisterDoctorDialog
          open={registerOpen}
          onOpenChange={setRegisterOpen}
          canReadStaff={session.permissions.includes("STAFF_READ")}
          canWriteStaff={session.permissions.includes("STAFF_WRITE")}
          // straight to the new doctor's page, where their working hours are set
          onRegistered={(doctor) => router.push(`/doctors/${doctor.doctorId}`)}
        />
      )}
    </AppShell>
  );
}
