"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { DoctorAgenda } from "@/components/doctor-agenda";
import { ErrorAlert } from "@/components/error-alert";
import { ScheduleEditor } from "@/components/schedule-editor";
import { UnavailabilityPanel } from "@/components/unavailability-panel";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useDoctors } from "@/lib/lookups";
import type { Session } from "@/lib/session";
import { useSession } from "@/lib/useSession";

export default function SchedulesPage() {
  return (
    <Suspense fallback={null}>
      <SchedulesRoute />
    </Suspense>
  );
}

function SchedulesRoute() {
  const session = useSession();

  if (!session) return null;

  return <SchedulesView session={session} />;
}

function SchedulesView({ session }: { session: Session }) {
  const fromUrl = useSearchParams().get("doctorId") ?? "";

  const [chosen, setChosen] = useState<string | null>(null);
  const [agendaKey, setAgendaKey] = useState(0);

  const { doctors, error, loaded } = useDoctors(true);

  const canWrite = session.permissions.includes("SCHEDULE_WRITE");
  const canRegister = session.permissions.includes("DOCTOR_WRITE");
  const canSeeBookings = session.permissions.includes("APPOINTMENT_READ");
  const canSeePatients = session.permissions.includes("PATIENT_READ");

  const selectedId =
    chosen ??
    (fromUrl ||
      (doctors.length === 1
        ? String(doctors[0].doctorId)
        : ""));

  const doctor =
    doctors.find((d) => String(d.doctorId) === selectedId) ?? null;

  function refreshAgenda() {
    setAgendaKey((key) => key + 1);
  }

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">
            Doctor schedules
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage doctors' working hours, appointments and time off.
          </p>
        </div>

        <ErrorAlert error={error} />

        {loaded && !error && doctors.length === 0 && (
          <Card className="p-6">
            <div className="space-y-3">
              <h2 className="font-semibold">No doctors available</h2>
              <p className="text-sm text-muted-foreground">
                There are no registered doctors to schedule yet.
              </p>

              {canRegister && (
                <Link href="/doctors" className={buttonVariants()}>
                  Register a doctor
                </Link>
              )}
            </div>
          </Card>
        )}

        {doctors.length > 0 && (
          <Card className="p-5">
            <div className="space-y-3">
              <div>
                <h2 className="font-semibold">Select a doctor</h2>
                <p className="text-sm text-muted-foreground">
                  Choose a doctor to view and manage their schedule.
                </p>
              </div>

              <div className="max-w-md space-y-1.5">
                <Label htmlFor="doctor">Doctor</Label>

                <Select
                  value={selectedId}
                  onValueChange={setChosen}
                >
                  <SelectTrigger id="doctor">
                    <SelectValue placeholder="Choose a doctor" />
                  </SelectTrigger>

                  <SelectContent>
                    {doctors.map((d) => (
                      <SelectItem
                        key={d.doctorId}
                        value={String(d.doctorId)}
                      >
                        {d.fullName} - {d.speciality}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>
          </Card>
        )}

        {doctor && (
          <>
            <Card className="border-primary/20 bg-muted/30 p-5">
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    Selected doctor
                  </p>
                  <h2 className="mt-1 text-xl font-semibold tracking-tight">
                    {doctor.fullName}
                  </h2>
                  <p className="mt-1 text-sm text-muted-foreground">
                    {doctor.speciality}
                  </p>
                </div>
              </div>
            </Card>

            <div className="space-y-3">
              {canSeeBookings && (
                <DoctorAgenda
                  key={`agenda-${doctor.doctorId}`}
                  doctorId={doctor.doctorId}
                  showPatientNames={canSeePatients}
                  reloadKey={agendaKey}
                />
              )}

              <ScheduleEditor
                key={`schedule-${doctor.doctorId}`}
                doctorId={doctor.doctorId}
                canWrite={canWrite}
                showBookings={canSeeBookings}
                showPatientNames={canSeePatients}
              />

              <UnavailabilityPanel
                key={`unavailability-${doctor.doctorId}`}
                doctorId={doctor.doctorId}
                canWrite={canWrite}
                showBookings={canSeeBookings}
                onChanged={refreshAgenda}
              />
            </div>
          </>
        )}
      </div>
    </AppShell>
  );
}
