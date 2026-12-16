"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import {
  Suspense,
  useEffect,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { DoctorAgenda } from "@/components/doctor-agenda";
import { ErrorAlert } from "@/components/error-alert";
import { ScheduleEditor } from "@/components/schedule-editor";
import { StatusBadge } from "@/components/status-badge";
import { UnavailabilityPanel } from "@/components/unavailability-panel";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Doctor, UpdateDoctorRequest } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function DoctorPage() {
  return (
    <Suspense fallback={null}>
      <DoctorPageRoute />
    </Suspense>
  );
}

function DoctorPageRoute() {
  const session = useSession();
  const params = useParams<{ id: string }>();

  if (!session) return null;

  return (
    <DoctorView
      session={session}
      doctorId={Number(params.id)}
    />
  );
}

function DoctorView({
  session,
  doctorId,
}: {
  session: Session;
  doctorId: number;
}) {
  const validId = Number.isInteger(doctorId) && doctorId > 0;

  const canEdit = session.permissions.includes("DOCTOR_WRITE");
  const canReadSchedules = session.permissions.includes("SCHEDULE_READ");
  const canWriteSchedules = session.permissions.includes("SCHEDULE_WRITE");

  const [doctor, setDoctor] = useState<Doctor | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [agendaKey, setAgendaKey] = useState(0);

  const [editing, setEditing] = useState(false);
  const [speciality, setSpeciality] = useState("");
  const [fee, setFee] = useState("");
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<unknown>(null);

  useEffect(() => {
    if (!validId) return;

    let cancelled = false;

    api<Doctor>(`/api/doctors/${doctorId}`)
      .then((loaded) => {
        if (!cancelled) {
          setDoctor(loaded);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [doctorId, validId]);

  function startEditing() {
    if (!doctor) return;

    setSpeciality(doctor.speciality);
    setFee(String(doctor.consultationFee));
    setSaveError(null);
    setEditing(true);
  }

  const feeValid = fee !== "" && Number.isFinite(Number(fee)) && Number(fee) >= 0;
  const canSave = speciality.trim() !== "" && feeValid && !saving;

  async function save(event: FormEvent) {
    event.preventDefault();

    if (!canSave) return;

    setSaving(true);
    setSaveError(null);

    try {
      const body: UpdateDoctorRequest = {
        speciality: speciality.trim(),
        consultationFee: Number(fee),
      };

      const updated = await api<Doctor>(`/api/doctors/${doctorId}`, {
        method: "PUT",
        body: JSON.stringify(body),
      });

      setDoctor(updated);
      setEditing(false);
      toast.success("Doctor updated");
    } catch (e) {
      setSaveError(e);
    } finally {
      setSaving(false);
    }
  }

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {doctor ? doctor.fullName : "Doctor"}
        </h1>

        <Link
          href="/doctors"
          className={buttonVariants({ variant: "outline" })}
        >
          All doctors
        </Link>
      </div>

      {!validId && (
        <p className="text-sm text-destructive">
          This is not a valid doctor link.
        </p>
      )}

      <ErrorAlert error={error} />

      {validId && !doctor && !error && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}

      {doctor && (
        <Card className="bg-background">
          <CardContent className="pt-6">
            {!editing ? (
              <div className="flex flex-wrap items-start justify-between gap-4">
                <dl className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Detail label="Employee ID">
                    <span className="font-mono">{doctor.employeeId}</span>
                  </Detail>

                  <Detail label="Speciality">
                    {doctor.speciality}
                  </Detail>

                  <Detail label="Consultation fee">
                    {money(doctor.consultationFee)}
                  </Detail>

                  <Detail label="Status">
                    <StatusBadge status={doctor.staffStatus} />
                  </Detail>
                </dl>

                {canEdit && (
                  <Button variant="outline" onClick={startEditing}>
                    Edit
                  </Button>
                )}
              </div>
            ) : (
              <form onSubmit={save} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="speciality">Speciality</Label>
                    <Input
                      id="speciality"
                      maxLength={100}
                      value={speciality}
                      onChange={(e) => setSpeciality(e.target.value)}
                    />
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="fee">Consultation fee (KES)</Label>
                    <Input
                      id="fee"
                      type="number"
                      min="0"
                      step="0.01"
                      value={fee}
                      onChange={(e) => setFee(e.target.value)}
                    />
                  </div>
                </div>

                <ErrorAlert error={saveError} />

                <div className="flex gap-2">
                  <Button type="submit" disabled={!canSave}>
                    {saving ? "Saving..." : "Save"}
                  </Button>

                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditing(false)}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </CardContent>
        </Card>
      )}

      {doctor &&
        canReadSchedules &&
        session.permissions.includes("APPOINTMENT_READ") && (
          <DoctorAgenda
            key={`agenda-${doctor.doctorId}`}
            doctorId={doctor.doctorId}
            showPatientNames={session.permissions.includes("PATIENT_READ")}
            reloadKey={agendaKey}
          />
        )}

      {doctor && canReadSchedules && (
        <ScheduleEditor
          key={doctor.doctorId}
          doctorId={doctor.doctorId}
          canWrite={canWriteSchedules}
          showBookings={session.permissions.includes("APPOINTMENT_READ")}
          showPatientNames={session.permissions.includes("PATIENT_READ")}
          onChanged={() => setAgendaKey((key) => key + 1)}
        />
      )}

      {doctor && canReadSchedules && (
        <UnavailabilityPanel
          key={`off-${doctor.doctorId}`}
          doctorId={doctor.doctorId}
          canWrite={canWriteSchedules}
          showBookings={session.permissions.includes("APPOINTMENT_READ")}
          onChanged={() => setAgendaKey((key) => key + 1)}
        />
      )}
    </AppShell>
  );
}

function Detail({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-1">
      <dt className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        {label}
      </dt>
      <dd>{children}</dd>
    </div>
  );
}
