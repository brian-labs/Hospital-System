"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { dateTime, money } from "@/lib/format";
import { useDoctors } from "@/lib/lookups";
import { can } from "@/lib/navigation";
import type { Session } from "@/lib/session";
import { hhmm } from "@/lib/slots";
import type { Appointment, InvoiceSummary, PageResponse, Patient, VisitNote } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function PatientDetailPage() {
  // useParams() needs a Suspense boundary: the id is only known at request time
  return (
    <Suspense fallback={null}>
      <PatientDetailRoute />
    </Suspense>
  );
}

function PatientDetailRoute() {
  const session = useSession();
  const params = useParams<{ id: string }>();
  if (!session) return null;
  return <PatientDetailView session={session} patientId={Number(params.id)} />;
}

/**
 * One page of a list endpoint. Each section loads on its own, so a section the user may
 * not read (403) shows its own message instead of breaking the whole page.
 */
function useApiPage<T>(path: string | null): { items: T[] | null; error: unknown } {
  const [result, setResult] = useState<{
    path: string;
    items: T[] | null;
    error: unknown;
  } | null>(null);

  useEffect(() => {
    if (!path) return;
    let cancelled = false;
    api<PageResponse<T>>(path)
      .then((page) => {
        if (!cancelled) setResult({ path, items: page.content, error: null });
      })
      .catch((e) => {
        if (!cancelled) setResult({ path, items: null, error: e });
      });
    return () => {
      cancelled = true;
    };
  }, [path]);

  if (!path || !result || result.path !== path) return { items: null, error: null };
  return { items: result.items, error: result.error };
}

function PatientDetailView({ session, patientId }: { session: Session; patientId: number }) {
  const validId = Number.isInteger(patientId) && patientId > 0;
  const perms = session.permissions;
  const canAppointments = can(perms, "APPOINTMENT_READ");
  const canNotes = can(perms, "VISITNOTE_READ");
  const canInvoices = can(perms, "INVOICE_READ");
  const canBook = can(perms, "APPOINTMENT_WRITE");

  const [patient, setPatient] = useState<Patient | null>(null);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!validId) return;
    let cancelled = false;
    api<Patient>(`/api/patients/${patientId}`)
      .then((loaded) => {
        if (!cancelled) setPatient(loaded);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [patientId, validId]);

  const appointments = useApiPage<Appointment>(
    validId && canAppointments ? `/api/appointments?patientId=${patientId}&size=50` : null,
  );
  const notes = useApiPage<VisitNote>(
    validId && canNotes ? `/api/patients/${patientId}/visit-notes?size=10` : null,
  );
  const invoices = useApiPage<InvoiceSummary>(
    validId && canInvoices ? `/api/invoices?patientId=${patientId}&size=20` : null,
  );

  const { doctors } = useDoctors(validId && can(perms, "DOCTOR_READ"));
  const doctorName = (id: number) =>
    doctors.find((d) => d.doctorId === id)?.fullName ?? `Doctor #${id}`;

  // newest first (the API returns appointments oldest first)
  const sortedAppointments = appointments.items
    ? [...appointments.items].sort((a, b) =>
        `${b.appointmentDate} ${b.appointmentTime}`.localeCompare(
          `${a.appointmentDate} ${a.appointmentTime}`,
        ),
      )
    : null;

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">{patient ? patient.fullName : "Patient"}</h1>
        <div className="flex gap-2">
          {canBook && patient && (
            <Link
              href={`/appointments/new?patientId=${patient.patientId}`}
              className={buttonVariants()}
            >
              Book appointment
            </Link>
          )}
          <Link href="/patients" className={buttonVariants({ variant: "outline" })}>
            All patients
          </Link>
        </div>
      </div>

      {!validId && <p className="text-sm text-destructive">This is not a valid patient link.</p>}
      <ErrorAlert error={error} />
      {validId && !patient && !error && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}

      {patient && (
        <Card className="bg-background">
          <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            <Detail label="MRN">
              <span className="font-mono">{patient.mrn}</span>
            </Detail>
            <Detail label="Age and gender">
              {patient.age} years, {patient.gender.charAt(0) + patient.gender.slice(1).toLowerCase()}
            </Detail>
            <Detail label="Date of birth">{patient.dateOfBirth}</Detail>
            <Detail label="Phone">{patient.phone}</Detail>
            <Detail label="Emergency contact">{patient.emergencyContact}</Detail>
            <Detail label="National ID">{patient.nationalId}</Detail>
          </CardContent>
        </Card>
      )}

      {patient && canAppointments && (
        <Section title="Appointments" error={appointments.error}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Time</TableHead>
                <TableHead>Doctor</TableHead>
                <TableHead>Status</TableHead>
                {canNotes && <TableHead />}
              </TableRow>
            </TableHeader>
            <TableBody>
              {sortedAppointments?.map((appointment) => (
                <TableRow key={appointment.appointmentId}>
                  <TableCell>{appointment.appointmentDate}</TableCell>
                  <TableCell className="font-mono">{hhmm(appointment.appointmentTime)}</TableCell>
                  <TableCell>{doctorName(appointment.doctorId)}</TableCell>
                  <TableCell>
                    <StatusBadge status={appointment.status} />
                  </TableCell>
                  {canNotes && (
                    <TableCell>
                      {appointment.status === "COMPLETED" && (
                        <Link
                          href={`/appointments/${appointment.appointmentId}/visit-note`}
                          className={buttonVariants({ variant: "outline", size: "sm" })}
                        >
                          View note
                        </Link>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}
              <EmptyRow
                loaded={sortedAppointments !== null}
                empty={sortedAppointments?.length === 0}
                failed={appointments.error !== null}
                message="No appointments yet"
                colSpan={canNotes ? 5 : 4}
              />
            </TableBody>
          </Table>
        </Section>
      )}

      {patient && canNotes && (
        <Card className="bg-background">
          <CardHeader>
            <CardTitle>Visit notes</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <ErrorAlert error={notes.error} />
            {notes.items === null && !notes.error && (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
            {notes.items?.length === 0 && (
              <p className="text-sm text-muted-foreground">No visit notes yet</p>
            )}
            {notes.items?.map((note) => (
              <div key={note.visitNoteId} className="space-y-1 rounded-md border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-muted-foreground">
                    {dateTime(note.visitDate)} · {doctorName(note.doctorId)}
                  </span>
                  <Link
                    href={`/appointments/${note.appointmentId}/visit-note`}
                    className="text-sm font-medium text-teal-700 hover:underline"
                  >
                    Open
                  </Link>
                </div>
                <p>
                  <span className="text-muted-foreground">Complaint: </span>
                  {note.chiefComplaint}
                </p>
                <p>
                  <span className="text-muted-foreground">Diagnosis: </span>
                  {note.diagnosis}
                </p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {patient && canInvoices && (
        <Section title="Invoices" error={invoices.error}>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Invoice</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
                <TableHead />
              </TableRow>
            </TableHeader>
            <TableBody>
              {invoices.items?.map((invoice) => (
                <TableRow key={invoice.invoiceId}>
                  <TableCell className="font-mono">#{invoice.invoiceId}</TableCell>
                  <TableCell>{dateTime(invoice.invoiceDate)}</TableCell>
                  <TableCell className="text-right">{money(invoice.netAmount)}</TableCell>
                  <TableCell>
                    <StatusBadge status={invoice.status} />
                  </TableCell>
                  <TableCell>
                    <Link
                      href={`/invoices/${invoice.invoiceId}`}
                      className={buttonVariants({ variant: "outline", size: "sm" })}
                    >
                      Open
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
              <EmptyRow
                loaded={invoices.items !== null}
                empty={invoices.items?.length === 0}
                failed={invoices.error !== null}
                message="No invoices yet"
                colSpan={5}
              />
            </TableBody>
          </Table>
        </Section>
      )}
    </AppShell>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-1">
      <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </div>
      <div>{children}</div>
    </div>
  );
}

function Section({
  title,
  error,
  children,
}: {
  title: string;
  error: unknown;
  children: ReactNode;
}) {
  return (
    <Card className="overflow-x-auto bg-background">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      {error ? (
        <CardContent>
          <ErrorAlert error={error} />
        </CardContent>
      ) : (
        children
      )}
    </Card>
  );
}

function EmptyRow({
  loaded,
  empty,
  failed,
  message,
  colSpan,
}: {
  loaded: boolean;
  empty: boolean;
  failed: boolean;
  message: string;
  colSpan: number;
}) {
  if (failed) return null;
  if (!loaded) {
    return (
      <TableRow>
        <TableCell colSpan={colSpan} className="text-muted-foreground">
          Loading...
        </TableCell>
      </TableRow>
    );
  }
  if (!empty) return null;
  return (
    <TableRow>
      <TableCell colSpan={colSpan} className="text-muted-foreground">
        {message}
      </TableCell>
    </TableRow>
  );
}
