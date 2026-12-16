"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ChevronLeft, ChevronRight, CalendarDays, Clock, CalendarOff } from "lucide-react";
import { Suspense, useState } from "react";

import { AppShell } from "@/components/app-shell";
import { DoctorAgenda } from "@/components/doctor-agenda";
import { ErrorAlert } from "@/components/error-alert";
import { ScheduleEditor } from "@/components/schedule-editor";
import { UnavailabilityPanel } from "@/components/unavailability-panel";
import { Button, buttonVariants } from "@/components/ui/button";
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

type ScheduleTab = "agenda" | "working-hours" | "time-off";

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
  const [activeTab, setActiveTab] = useState<ScheduleTab>("agenda");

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

  const doctorIndex = doctor
    ? doctors.findIndex((d) => d.doctorId === doctor.doctorId)
    : -1;

  const previousDoctor =
    doctorIndex > 0 ? doctors[doctorIndex - 1] : null;

  const nextDoctor =
    doctorIndex >= 0 && doctorIndex < doctors.length - 1
      ? doctors[doctorIndex + 1]
      : null;

  function refreshAgenda() {
    setAgendaKey((key) => key + 1);
  }

  function selectDoctor(doctorId: number) {
    setChosen(String(doctorId));
    setActiveTab("agenda");
  }

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Doctor schedules
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View appointments and manage doctors' working hours and time off.
            </p>
          </div>

          {canRegister && (
            <Link
              href="/doctors"
              className={buttonVariants({ variant: "outline" })}
            >
              Manage doctors
            </Link>
          )}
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
          <>
            <Card className="p-4">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1 space-y-2">
                  <div>
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Schedule for
                    </p>

                    <h2 className="mt-1 text-lg font-semibold">
                      {doctor?.fullName ?? "Select a doctor"}
                    </h2>

                    {doctor && (
                      <p className="text-sm text-muted-foreground">
                        {doctor.speciality}
                      </p>
                    )}
                  </div>

                  <div className="max-w-md space-y-1.5">
                    <Label htmlFor="doctor">Doctor</Label>

                    <Select
                      value={selectedId}
                      onValueChange={(value) => {
                        setChosen(value);
                        setActiveTab("agenda");
                      }}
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

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Previous doctor"
                    disabled={!previousDoctor}
                    onClick={() => {
                      if (previousDoctor) selectDoctor(previousDoctor.doctorId);
                    }}
                  >
                    <ChevronLeft aria-hidden />
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    aria-label="Next doctor"
                    disabled={!nextDoctor}
                    onClick={() => {
                      if (nextDoctor) selectDoctor(nextDoctor.doctorId);
                    }}
                  >
                    <ChevronRight aria-hidden />
                  </Button>

                  {doctor && (
                    <Link
                      href={`/doctors/${doctor.doctorId}`}
                      className={buttonVariants({ variant: "outline" })}
                    >
                      View doctor
                    </Link>
                  )}
                </div>
              </div>
            </Card>

            {doctor && (
              <>
                <div
                  role="tablist"
                  aria-label="Doctor schedule sections"
                  className="flex flex-wrap gap-1 border-b"
                >
                  {canSeeBookings && (
                    <button
                      type="button"
                      role="tab"
                      aria-selected={activeTab === "agenda"}
                      onClick={() => setActiveTab("agenda")}
                      className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                        activeTab === "agenda"
                          ? "border-primary text-primary"
                          : "border-transparent text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <CalendarDays className="size-4" />
                      Agenda
                    </button>
                  )}

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "working-hours"}
                    onClick={() => setActiveTab("working-hours")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                      activeTab === "working-hours"
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <Clock className="size-4" />
                    Working hours
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={activeTab === "time-off"}
                    onClick={() => setActiveTab("time-off")}
                    className={`inline-flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                      activeTab === "time-off"
                        ? "border-primary text-primary"
                        : "border-transparent text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    <CalendarOff className="size-4" />
                    Time off
                  </button>
                </div>

                {activeTab === "agenda" && canSeeBookings && (
                  <div role="tabpanel">
                    <DoctorAgenda
                      key={`agenda-${doctor.doctorId}`}
                      doctorId={doctor.doctorId}
                      showPatientNames={canSeePatients}
                      reloadKey={agendaKey}
                    />
                  </div>
                )}

                {activeTab === "working-hours" && (
                  <div role="tabpanel">
                    <ScheduleEditor
                      key={`schedule-${doctor.doctorId}`}
                      doctorId={doctor.doctorId}
                      canWrite={canWrite}
                      showBookings={canSeeBookings}
                      showPatientNames={canSeePatients}
                    />
                  </div>
                )}

                {activeTab === "time-off" && (
                  <div role="tabpanel">
                    <UnavailabilityPanel
                      key={`unavailability-${doctor.doctorId}`}
                      doctorId={doctor.doctorId}
                      canWrite={canWrite}
                      showBookings={canSeeBookings}
                      onChanged={refreshAgenda}
                    />
                  </div>
                )}
              </>
            )}
          </>
        )}
      </div>
    </AppShell>
  );
}
