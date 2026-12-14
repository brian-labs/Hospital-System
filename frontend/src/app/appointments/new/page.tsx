"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import { useDoctors } from "@/lib/lookups";
import { freeSlots } from "@/lib/slots";
import type { Appointment, PageResponse, Patient, Schedule } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function BookAppointmentPage() {
  // useSearchParams needs a Suspense boundary
  return (
    <Suspense fallback={null}>
      <BookAppointmentForm />
    </Suspense>
  );
}

function BookAppointmentForm() {
  const session = useSession();
  const ready = session !== null;
  const { doctors, error: doctorsError } = useDoctors(ready);

  const [patientQuery, setPatientQuery] = useState("");
  const [patientResults, setPatientResults] = useState<Patient[] | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [searchError, setSearchError] = useState<unknown>(null);

  const [doctorId, setDoctorId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [slots, setSlots] = useState<string[] | null>(null);
  const [slotsError, setSlotsError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [submitError, setSubmitError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);
  const [booked, setBooked] = useState<Appointment | null>(null);

  // coming from a patient's page: /appointments/new?patientId=7 selects that patient
  const presetPatientId = useSearchParams().get("patientId");
  useEffect(() => {
    if (!ready || !presetPatientId) return;
    let cancelled = false;
    api<Patient>(`/api/patients/${presetPatientId}`)
      .then((loaded) => {
        if (!cancelled) setPatient(loaded);
      })
      .catch(() => {
        // the patient can still be searched for by hand
      });
    return () => {
      cancelled = true;
    };
  }, [ready, presetPatientId]);

  // Free slots for the chosen doctor and date: schedule blocks minus appointments already taken.
  useEffect(() => {
    if (!ready || !doctorId || !date) return;
    let cancelled = false;

    Promise.all([
      api<Schedule[]>(`/api/doctors/${doctorId}/schedules`),
      api<PageResponse<Appointment>>(
        `/api/appointments?doctorId=${doctorId}&date=${date}&size=100`,
      ),
    ])
      .then(([schedules, appointments]) => {
        if (cancelled) return;
        const taken = appointments.content
          .filter((a) => a.status !== "CANCELLED" && a.status !== "NO_SHOW")
          .map((a) => a.appointmentTime);
        setSlots(freeSlots(schedules, date, taken));
        setSlotsError(null);
      })
      .catch((e) => {
        if (cancelled) return;
        setSlots(null);
        setSlotsError(e);
      });

    return () => {
      cancelled = true;
    };
  }, [ready, doctorId, date, reloadKey]);

  if (!session) return null;

  async function searchPatients(event: FormEvent) {
    event.preventDefault();
    setSearchError(null);
    try {
      const params = new URLSearchParams({ q: patientQuery.trim(), size: "5" });
      const page = await api<PageResponse<Patient>>(`/api/patients?${params.toString()}`);
      setPatientResults(page.content);
    } catch (e) {
      setSearchError(e);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!patient || !doctorId || !date || !time) return;
    setBusy(true);
    setSubmitError(null);
    try {
      const appointment = await api<Appointment>("/api/appointments", {
        method: "POST",
        body: JSON.stringify({
          patientId: patient.patientId,
          doctorId: Number(doctorId),
          appointmentDate: date,
          appointmentTime: time,
        }),
      });
      setBooked(appointment);
      toast.success("Appointment booked");
    } catch (e) {
      setSubmitError(e);
      setTime("");
      setReloadKey((key) => key + 1); // the slot may have been taken meanwhile
    } finally {
      setBusy(false);
    }
  }

  function reset() {
    setPatient(null);
    setPatientResults(null);
    setPatientQuery("");
    setDoctorId("");
    setDate("");
    setTime("");
    setSlots(null);
    setBooked(null);
    setSubmitError(null);
  }

  const doctor = doctors.find((d) => String(d.doctorId) === doctorId);

  if (booked && patient) {
    return (
      <AppShell session={session}>
        <Card className="bg-background">
          <CardHeader>
            <CardTitle className="text-xl">Appointment booked</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>
              <strong>{patient.fullName}</strong> ({patient.mrn}) sees{" "}
              <strong>{doctor?.fullName ?? `doctor #${booked.doctorId}`}</strong> on{" "}
              <strong>{booked.appointmentDate}</strong> at{" "}
              <strong>{booked.appointmentTime.slice(0, 5)}</strong>.
            </p>
            <div className="flex gap-2">
              <Button onClick={reset}>Book another</Button>
              <Link href="/appointments" className={buttonVariants({ variant: "outline" })}>
                View appointments
              </Link>
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell session={session}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Book appointment</h1>
        <Link href="/appointments" className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
      </div>

      <Card className="bg-background">
        <CardContent className="space-y-6 pt-6">
          {/* 1. patient */}
          <section className="space-y-2">
            <Label htmlFor="patientQuery">1. Patient</Label>
            {patient ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <div>
                  <div className="font-medium">{patient.fullName}</div>
                  <div className="font-mono text-xs text-muted-foreground">
                    {patient.mrn} · {patient.phone}
                  </div>
                </div>
                <Button variant="outline" size="sm" onClick={() => setPatient(null)}>
                  Change
                </Button>
              </div>
            ) : (
              <>
                <form onSubmit={searchPatients} className="flex gap-2">
                  <Input
                    id="patientQuery"
                    placeholder="Search by name, MRN or phone"
                    value={patientQuery}
                    onChange={(e) => setPatientQuery(e.target.value)}
                  />
                  <Button type="submit" variant="outline">
                    Search
                  </Button>
                </form>
                <ErrorAlert error={searchError} />
                {patientResults && patientResults.length === 0 && (
                  <p className="text-sm text-muted-foreground">No patients found</p>
                )}
                {patientResults && patientResults.length > 0 && (
                  <ul className="divide-y rounded-md border">
                    {patientResults.map((result) => (
                      <li key={result.patientId}>
                        <button
                          type="button"
                          className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted"
                          onClick={() => setPatient(result)}
                        >
                          <span className="font-medium">{result.fullName}</span>
                          <span className="font-mono text-xs text-muted-foreground">
                            {result.mrn} · {result.phone}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>

          <form onSubmit={submit} className="space-y-6">
            {/* 2. doctor and date */}
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="doctor">2. Doctor</Label>
                <Select
                  value={doctorId}
                  onValueChange={(value) => {
                    setDoctorId(value);
                    setTime("");
                    setSlots(null);
                  }}
                >
                  <SelectTrigger id="doctor" className="w-full">
                    <SelectValue placeholder="Choose a doctor" />
                  </SelectTrigger>
                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem key={d.doctorId} value={String(d.doctorId)}>
                        {d.fullName} · {d.speciality}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <ErrorAlert error={doctorsError} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="date">3. Date</Label>
                <Input
                  id="date"
                  type="date"
                  value={date}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTime("");
                    setSlots(null);
                  }}
                />
              </div>
            </section>

            {/* 3. time slot */}
            <section className="space-y-2">
              <Label>4. Time</Label>
              <ErrorAlert error={slotsError} />
              {(!doctorId || !date) && (
                <p className="text-sm text-muted-foreground">Choose a doctor and a date first.</p>
              )}
              {doctorId && date && slots === null && !slotsError && (
                <p className="text-sm text-muted-foreground">Loading free slots...</p>
              )}
              {slots !== null && slots.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No free slots for this doctor on this date. Try another day.
                </p>
              )}
              {slots !== null && slots.length > 0 && (
                <div className="flex flex-wrap gap-2">
                  {slots.map((slot) => (
                    <Button
                      key={slot}
                      type="button"
                      size="sm"
                      variant={time === slot ? "default" : "outline"}
                      onClick={() => setTime(slot)}
                    >
                      {slot}
                    </Button>
                  ))}
                </div>
              )}
            </section>

            <ErrorAlert error={submitError} />

            <Button type="submit" disabled={busy || !patient || !doctorId || !date || !time}>
              {busy ? "Booking..." : "Book appointment"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}
