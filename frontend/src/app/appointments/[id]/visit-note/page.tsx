"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useState, type ChangeEvent, type FormEvent, type ReactNode } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { api, ApiRequestError } from "@/lib/api";
import { useDoctors, usePatientLookup } from "@/lib/lookups";
import type { Session } from "@/lib/session";
import { hhmm } from "@/lib/slots";
import type { Appointment, AppointmentState, VisitNote } from "@/lib/types";
import { useSession } from "@/lib/useSession";

// The limits mirror CreateVisitNoteRequest on the backend.
const FIELDS = [
  { key: "chiefComplaint", label: "Chief complaint", max: 2000, required: true, rows: 3 },
  { key: "symptoms", label: "Symptoms", max: 4000, required: true, rows: 5 },
  { key: "diagnosis", label: "Diagnosis", max: 2000, required: true, rows: 3 },
  { key: "treatmentPlan", label: "Treatment plan (optional)", max: 4000, required: false, rows: 5 },
] as const;

type FieldKey = (typeof FIELDS)[number]["key"];

const EMPTY_FORM: Record<FieldKey, string> = {
  chiefComplaint: "",
  symptoms: "",
  diagnosis: "",
  treatmentPlan: "",
};

export default function VisitNotePage() {
  const session = useSession();
  if (!session) return null;
  return <VisitNoteView session={session} />;
}

function VisitNoteView({ session }: { session: Session }) {
  const params = useParams<{ id: string }>();
  const appointmentId = Number(params.id);
  const validId = Number.isInteger(appointmentId) && appointmentId > 0;

  const canRead = session.permissions.includes("VISITNOTE_READ");
  const canWrite = session.permissions.includes("VISITNOTE_WRITE");

  const [appointment, setAppointment] = useState<Appointment | null>(null);
  const [note, setNote] = useState<VisitNote | null>(null);
  const [loadError, setLoadError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [form, setForm] = useState<Record<FieldKey, string>>(EMPTY_FORM);
  const [busy, setBusy] = useState(false);
  const [submitError, setSubmitError] = useState<unknown>(null);

  const { doctors } = useDoctors(validId);
  const patients = usePatientLookup(appointment ? [appointment.patientId] : [], validId);

  useEffect(() => {
    if (!validId) return;
    let cancelled = false;

    const loadNote: Promise<VisitNote | null> = canRead
      ? api<VisitNote>(`/api/appointments/${appointmentId}/visit-note`).catch((e) => {
          // a 404 only means no note has been recorded yet
          if (e instanceof ApiRequestError && e.status === 404) return null;
          throw e;
        })
      : Promise.resolve(null);

    Promise.all([api<Appointment>(`/api/appointments/${appointmentId}`), loadNote])
      .then(([loadedAppointment, loadedNote]) => {
        if (cancelled) return;
        setAppointment(loadedAppointment);
        setNote(loadedNote);
        setLoadError(null);
      })
      .catch((e) => {
        if (!cancelled) setLoadError(e);
      });

    return () => {
      cancelled = true;
    };
  }, [appointmentId, validId, canRead, reloadKey]);

  function onChange(field: FieldKey) {
    return (event: ChangeEvent<HTMLTextAreaElement>) => {
      const value = event.target.value;
      setForm((previous) => ({ ...previous, [field]: value }));
    };
  }

  const ready = FIELDS.every((field) => !field.required || form[field.key].trim().length > 0);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !ready) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const saved = await api<VisitNote>(`/api/appointments/${appointmentId}/visit-note`, {
        method: "POST",
        body: JSON.stringify({
          chiefComplaint: form.chiefComplaint.trim(),
          symptoms: form.symptoms.trim(),
          diagnosis: form.diagnosis.trim(),
          treatmentPlan: form.treatmentPlan.trim() || null,
        }),
      });
      setNote(saved);
      setReloadKey((key) => key + 1); // the appointment is now COMPLETED
      toast.success("Visit note saved. The appointment is now completed.");
    } catch (e) {
      setSubmitError(e);
      // 409: a note already exists (for example saved from another tab), so show it
      if (e instanceof ApiRequestError && e.status === 409) setReloadKey((key) => key + 1);
    } finally {
      setBusy(false);
    }
  }

  const patient = appointment ? patients[appointment.patientId] : null;
  const doctor = appointment ? doctors.find((d) => d.doctorId === appointment.doctorId) : null;
  const canRecord = canWrite && appointment?.status === "CHECKED_IN" && note === null;

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Visit note</h1>
        <Link href="/appointments" className={buttonVariants({ variant: "outline" })}>
          Back to appointments
        </Link>
      </div>

      {!validId && (
        <p className="text-sm text-destructive">This is not a valid appointment link.</p>
      )}
      <ErrorAlert error={loadError} />
      {validId && !appointment && !loadError && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}

      {appointment && (
        <>
          <Card className="bg-background">
            <CardContent className="grid gap-4 pt-6 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Patient">
                <div className="font-medium">
                  {patient ? patient.fullName : `Patient #${appointment.patientId}`}
                </div>
                {patient && (
                  <div className="font-mono text-xs text-muted-foreground">{patient.mrn}</div>
                )}
              </Detail>
              <Detail label="Doctor">
                {doctor ? doctor.fullName : `Doctor #${appointment.doctorId}`}
              </Detail>
              <Detail label="When">
                {appointment.appointmentDate} at {hhmm(appointment.appointmentTime)}
              </Detail>
              <Detail label="Status">
                <StatusBadge status={appointment.status} />
              </Detail>
            </CardContent>
          </Card>

          {note && <NoteCard note={note} />}

          {!note && canRecord && (
            <Card className="bg-background">
              <CardHeader>
                <CardTitle className="text-xl">Record visit note</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={submit} className="space-y-5">
                  {FIELDS.map((field) => (
                    <div key={field.key} className="space-y-1.5">
                      <div className="flex items-baseline justify-between">
                        <Label htmlFor={field.key}>{field.label}</Label>
                        <span className="text-xs text-muted-foreground">
                          {form[field.key].length}/{field.max}
                        </span>
                      </div>
                      <Textarea
                        id={field.key}
                        rows={field.rows}
                        maxLength={field.max}
                        required={field.required}
                        value={form[field.key]}
                        onChange={onChange(field.key)}
                      />
                    </div>
                  ))}

                  <p className="text-sm text-muted-foreground">
                    Saving the note completes the appointment. Notes cannot be edited afterwards.
                  </p>

                  <ErrorAlert error={submitError} />

                  <Button type="submit" disabled={busy || !ready}>
                    {busy ? "Saving..." : "Save visit note"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}

          {!note && !canRecord && (
            <Card className="bg-background">
              <CardContent className="pt-6 text-sm text-muted-foreground">
                {whyNoNote(appointment.status, canRead, canWrite)}
              </CardContent>
            </Card>
          )}
        </>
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

function NoteCard({ note }: { note: VisitNote }) {
  const sections: [string, string | null][] = [
    ["Chief complaint", note.chiefComplaint],
    ["Symptoms", note.symptoms],
    ["Diagnosis", note.diagnosis],
    ["Treatment plan", note.treatmentPlan],
  ];
  return (
    <Card className="bg-background">
      <CardHeader>
        <CardTitle className="text-xl">Visit note</CardTitle>
        <p className="text-sm text-muted-foreground">
          Recorded {new Date(note.visitDate).toLocaleString()}
        </p>
      </CardHeader>
      <CardContent className="space-y-5">
        {sections.map(([label, value]) => (
          <div key={label} className="space-y-1">
            <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
              {label}
            </div>
            {value ? (
              <p className="whitespace-pre-wrap">{value}</p>
            ) : (
              <p className="text-muted-foreground">Not recorded</p>
            )}
          </div>
        ))}
      </CardContent>
    </Card>
  );
}

function whyNoNote(status: AppointmentState, canRead: boolean, canWrite: boolean): string {
  switch (status) {
    case "BOOKED":
      return "The patient has not been checked in yet. Check them in from the appointments list, then record the note.";
    case "RESCHEDULE_REQUIRED":
     return "This appointment needs a new time, so there is no visit note yet.";
    case "CANCELLED":
      return "This appointment was cancelled, so there is no visit note.";
    case "NO_SHOW":
      return "The patient did not attend, so there is no visit note.";
    case "CHECKED_IN":
      return canWrite
        ? "No visit note has been recorded yet."
        : "The treating doctor has not recorded the visit note yet.";
    case "COMPLETED":
      return canRead
        ? "No visit note was found for this appointment."
        : "You do not have permission to view visit notes.";
  }
}
