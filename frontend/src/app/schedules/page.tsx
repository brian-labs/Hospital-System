"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { ScheduleEditor } from "@/components/schedule-editor";
import { buttonVariants } from "@/components/ui/button";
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
import { DoctorAgenda } from "@/components/doctor-agenda";
import { UnavailabilityPanel } from "@/components/unavailability-panel";


export default function SchedulesPage() {
  // useSearchParams needs a Suspense boundary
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

  // an explicit choice wins, then ?doctorId=, then the only doctor if there is just one
  const selectedId =
    chosen ?? (fromUrl || (doctors.length === 1 ? String(doctors[0].doctorId) : ""));
  const doctor = doctors.find((d) => String(d.doctorId) === selectedId) ?? null;

  return (
    <AppShell session={session}>
      <h1 className="text-2xl font-semibold">Schedules</h1>

      <ErrorAlert error={error} />

      {loaded && !error && doctors.length === 0 && (
        <p className="text-sm text-muted-foreground">
          There are no doctors yet, so there is nothing to schedule.{" "}
          {canRegister && (
            <Link href="/doctors" className="underline">
              Register a doctor first.
            </Link>
          )}
        </p>
      )}

      {doctors.length > 0 && (
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div className="space-y-1.5">
            <Label htmlFor="doctor">Doctor</Label>
            <Select value={selectedId} onValueChange={setChosen}>
              <SelectTrigger id="doctor" className="w-72">
                <SelectValue placeholder="Choose a doctor" />
              </SelectTrigger>
              <SelectContent>
                {doctors.map((d) => (
                  <SelectItem key={d.doctorId} value={String(d.doctorId)}>
                    {d.fullName} - {d.speciality}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
                 {doctor && canSeeBookings && (
        <DoctorAgenda
          key={`agenda-${doctor.doctorId}`}
          doctorId={doctor.doctorId}
          showPatientNames={canSeePatients}
          reloadKey={agendaKey}
        />
      )}
      {doctor && (
        <ScheduleEditor
          key={doctor.doctorId}
          /* keep your existing props here */
          showBookings={canSeeBookings}
          showPatientNames={canSeePatients}
          onChanged={() => setAgendaKey((key) => key + 1)}
        />
      )}
      {doctor && (
        <UnavailabilityPanel
          key={`off-${doctor.doctorId}`}
          doctorId={doctor.doctorId}
          canWrite={canWrite}
          showBookings={canSeeBookings}
          onChanged={() => setAgendaKey((key) => key + 1)}
        />
      )}       </div>
      )}
           {doctor && (
        <ScheduleEditor
          key={doctor.doctorId}
          doctorId={doctor.doctorId}
          canWrite={canWrite}
          showBookings={canSeeBookings}
          showPatientNames={canSeePatients}
        />
      )}
    </AppShell>
  );
}
