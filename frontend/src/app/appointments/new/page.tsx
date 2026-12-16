"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { Button, buttonVariants } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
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
import { shortDate } from "@/lib/schedule";
import { freeSlots, hhmm } from "@/lib/slots";

import type {
  Appointment,
  DoctorUnavailability,
  PageResponse,
  Patient,
  RescheduleResult,
  Schedule,
} from "@/lib/types";

import { useSession } from "@/lib/useSession";

export default function BookAppointmentPage() {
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

  const query = useSearchParams();

  const rescheduleId = query.get("reschedule");
  const presetPatientId = query.get("patientId");

  const [patientQuery, setPatientQuery] = useState("");
  const [patientResults, setPatientResults] =
    useState<Patient[] | null>(null);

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

  // Original appointment being rescheduled.
  const [original, setOriginal] = useState<Appointment | null>(null);
  const [originalError, setOriginalError] = useState<unknown>(null);

  // Load original appointment and its patient.
  useEffect(() => {
    if (!ready || !rescheduleId) return;

    let cancelled = false;

    api<Appointment>(`/api/appointments/${rescheduleId}`)
      .then(async (loaded) => {
        const loadedPatient = await api<Patient>(
          `/api/patients/${loaded.patientId}`
        );

        if (cancelled) return;

        setOriginal(loaded);
        setPatient(loadedPatient);
        setDoctorId(String(loaded.doctorId));
      })
      .catch((e) => {
        if (!cancelled) {
          setOriginalError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [ready, rescheduleId]);

  // Load a preset patient when coming from a patient's page.
  useEffect(() => {
    if (!ready || !presetPatientId || rescheduleId) return;

    let cancelled = false;

    api<Patient>(`/api/patients/${presetPatientId}`)
      .then((loaded) => {
        if (!cancelled) {
          setPatient(loaded);
        }
      })
      .catch(() => {
        // Patient can still be searched for manually.
      });

    return () => {
      cancelled = true;
    };
  }, [ready, presetPatientId, rescheduleId]);

  // Load available slots for the selected doctor and date.
  useEffect(() => {
    if (!ready || !doctorId || !date) return;

    let cancelled = false;

    Promise.all([
      api<Schedule[]>(
        `/api/doctors/${doctorId}/schedules`
      ),

      api<PageResponse<Appointment>>(
        `/api/appointments?doctorId=${doctorId}&date=${date}&size=100`
      ),

      // Doctor unavailability.
      // Backend still validates availability during submission.
      api<DoctorUnavailability[]>(
        `/api/doctors/${doctorId}/unavailability`
      ).catch(() => [] as DoctorUnavailability[]),
    ])
      .then(([schedules, appointments, away]) => {
        if (cancelled) return;

        const taken = appointments.content
          // Exclude the original appointment when rescheduling.
          .filter(
            (a) =>
              a.appointmentId !== original?.appointmentId &&
              a.status !== "CANCELLED" &&
              a.status !== "NO_SHOW"
          )
          .map((a) => a.appointmentTime);

        setSlots(
          freeSlots(schedules, date, taken, away)
        );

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
  }, [
    ready,
    doctorId,
    date,
    reloadKey,
    original?.appointmentId,
  ]);

  if (!session) return null;

  async function searchPatients(event: FormEvent) {
    event.preventDefault();

    setSearchError(null);

    try {
      const params = new URLSearchParams({
        q: patientQuery.trim(),
        size: "5",
      });

      const page = await api<PageResponse<Patient>>(
        `/api/patients?${params.toString()}`
      );

      setPatientResults(page.content);
    } catch (e) {
      setSearchError(e);
    }
  }

  // Book a new appointment or reschedule an existing one.
  async function submit(event: FormEvent) {
    event.preventDefault();

    if (!patient || !doctorId || !date || !time) return;

    // Prevent accidentally creating a new appointment
    // while the original appointment is still loading.
    if (rescheduleId && !original) return;

    setBusy(true);
    setSubmitError(null);

    try {
      let appointment: Appointment;

      if (original) {
        // Reschedule existing appointment.
        const result = await api<RescheduleResult>(
          `/api/appointments/${original.appointmentId}/reschedule`,
          {
            method: "POST",
            body: JSON.stringify({
              doctorId: Number(doctorId),
              appointmentDate: date,
              appointmentTime: time,
            }),
          }
        );

        appointment = result.replacementAppointment;
      } else {
        // Normal appointment booking.
        appointment = await api<Appointment>(
          "/api/appointments",
          {
            method: "POST",
            body: JSON.stringify({
              patientId: patient.patientId,
              doctorId: Number(doctorId),
              appointmentDate: date,
              appointmentTime: time,
            }),
          }
        );
      }

      setBooked(appointment);

      toast.success(
        original
          ? "Appointment rescheduled"
          : "Appointment booked"
      );
    } catch (e) {
      setSubmitError(e);
      setTime("");

      // Refresh availability because the selected slot
      // may have been taken by another user.
      setReloadKey((key) => key + 1);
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

  const doctor = doctors.find(
    (d) => String(d.doctorId) === doctorId
  );

  // Successful booking or rescheduling.
  if (booked && patient) {
    return (
      <AppShell session={session}>
        <Card className="bg-background">
          <CardHeader>
            <CardTitle className="text-xl">
              {original
                ? "Appointment rescheduled"
                : "Appointment booked"}
            </CardTitle>
          </CardHeader>

          <CardContent className="space-y-4">
            <p>
              <strong>{patient.fullName}</strong> ({patient.mrn}) sees{" "}
              <strong>
                {doctor?.fullName ??
                  `doctor #${booked.doctorId}`}
              </strong>{" "}
              on{" "}
              <strong>{booked.appointmentDate}</strong> at{" "}
              <strong>
                {hhmm(booked.appointmentTime)}
              </strong>.
            </p>

            <div className="flex flex-wrap gap-2">
              {!original && (
                <Button onClick={reset}>
                  Book another
                </Button>
              )}

              <Link
                href="/appointments"
                className={buttonVariants({
                  variant: original ? "default" : "outline",
                })}
              >
                {original
                  ? "Back to appointments"
                  : "View appointments"}
              </Link>
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  // Prevent rendering an active form after an invalid reschedule request.
  const loadingOriginal =
    Boolean(rescheduleId) && !original && !originalError;

  const invalidOriginal =
    Boolean(rescheduleId) && !original && Boolean(originalError);

  // Free slots only mean something while a doctor and a date are chosen.
  const shownSlots = ready && doctorId && date ? slots : null;

  return (
    <AppShell session={session}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">
          {rescheduleId
            ? "Reschedule appointment"
            : "Book appointment"}
        </h1>

        <Link
          href="/appointments"
          className={buttonVariants({
            variant: "outline",
          })}
        >
          Cancel
        </Link>
      </div>

      {/* Original appointment loading/error */}
      <ErrorAlert error={originalError} />

      {loadingOriginal && (
        <p className="text-sm text-muted-foreground">
          Loading original appointment...
        </p>
      )}

      {/* Original appointment information */}
      {original && (
        <div className="rounded-md border border-orange-600/30 bg-orange-50 px-3 py-2 text-sm text-orange-900">
          This appointment was on{" "}
          <strong>
            {shortDate(original.appointmentDate)}
          </strong>{" "}
          at{" "}
          <strong>
            {hhmm(original.appointmentTime)}
          </strong>
          . Pick a new time. The doctor can be changed. The
          old appointment is cancelled when you confirm.
        </div>
      )}

      <Card className="bg-background">
        <CardContent className="space-y-6 pt-6">

          {/* 1. Patient */}
          <section className="space-y-2">
            <Label htmlFor="patientQuery">
              1. Patient
            </Label>

            {patient ? (
              <div className="flex items-center justify-between rounded-md border px-3 py-2">
                <div>
                  <div className="font-medium">
                    {patient.fullName}
                  </div>

                  <div className="font-mono text-xs text-muted-foreground">
                    {patient.mrn} · {patient.phone}
                  </div>
                </div>

                {!rescheduleId && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setPatient(null)}
                  >
                    Change
                  </Button>
                )}
              </div>
            ) : (
              <>
                <form
                  onSubmit={searchPatients}
                  className="flex gap-2"
                >
                  <Input
                    id="patientQuery"
                    placeholder="Search by name, MRN or phone"
                    value={patientQuery}
                    onChange={(e) =>
                      setPatientQuery(e.target.value)
                    }
                  />

                  <Button
                    type="submit"
                    variant="outline"
                  >
                    Search
                  </Button>
                </form>

                <ErrorAlert error={searchError} />

                {patientResults &&
                  patientResults.length === 0 && (
                    <p className="text-sm text-muted-foreground">
                      No patients found
                    </p>
                  )}

                {patientResults &&
                  patientResults.length > 0 && (
                    <ul className="divide-y rounded-md border">
                      {patientResults.map((result) => (
                        <li key={result.patientId}>
                          <button
                            type="button"
                            className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted"
                            onClick={() => setPatient(result)}
                          >
                            <span className="font-medium">
                              {result.fullName}
                            </span>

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

          <form
            onSubmit={submit}
            className="space-y-6"
          >
            {/* 2. Doctor and date */}
            <section className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="doctor">
                  2. Doctor
                </Label>

                <Select
                  value={doctorId}
                  onValueChange={(value) => {
                    setDoctorId(value);
                    setTime("");
                    setSlots(null);
                  }}
                  disabled={loadingOriginal || invalidOriginal}
                >
                  <SelectTrigger
                    id="doctor"
                    className="w-full"
                  >
                    <SelectValue placeholder="Choose a doctor" />
                  </SelectTrigger>

                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem
                        key={d.doctorId}
                        value={String(d.doctorId)}
                      >
                        {d.fullName} · {d.speciality}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>

                <ErrorAlert error={doctorsError} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="date">
                  3. Date
                </Label>

                <Input
                  id="date"
                  type="date"
                  value={date}
                  disabled={loadingOriginal || invalidOriginal}
                  onChange={(e) => {
                    setDate(e.target.value);
                    setTime("");
                    setSlots(null);
                  }}
                />
              </div>
            </section>

            {/* 3. Available time slots */}
            <section className="space-y-2">
              <Label>4. Time</Label>

              <ErrorAlert error={slotsError} />

              {(!doctorId || !date) && (
                <p className="text-sm text-muted-foreground">
                  Choose a doctor and a date first.
                </p>
              )}

              {doctorId &&
                date &&
                shownSlots === null &&
                !slotsError && (
                  <p className="text-sm text-muted-foreground">
                    Loading free slots...
                  </p>
                )}

              {shownSlots !== null &&
                shownSlots.length === 0 && (
                  <p className="text-sm text-muted-foreground">
                    No free slots for this doctor on this
                    date. Try another day.
                  </p>
                )}

              {shownSlots !== null &&
                shownSlots.length > 0 && (
                  <div className="flex flex-wrap gap-2">
                    {shownSlots.map((slot) => (
                      <Button
                        key={slot}
                        type="button"
                        size="sm"
                        variant={
                          time === slot
                            ? "default"
                            : "outline"
                        }
                        onClick={() => setTime(slot)}
                      >
                        {slot}
                      </Button>
                    ))}
                  </div>
                )}
            </section>

            <ErrorAlert error={submitError} />

            <Button
              type="submit"
              disabled={
                busy ||
                loadingOriginal ||
                invalidOriginal ||
                !patient ||
                !doctorId ||
                !date ||
                !time
              }
            >
              {busy
                ? original
                  ? "Rescheduling..."
                  : "Booking..."
                : original
                  ? "Confirm new time"
                  : "Book appointment"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}
