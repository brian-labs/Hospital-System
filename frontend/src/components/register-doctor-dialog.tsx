"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api, ApiRequestError } from "@/lib/api";
import { useDoctors } from "@/lib/lookups";
import { todayIso } from "@/lib/slots";
import type {
  CreateDoctorRequest,
  CreateStaffRequest,
  Department,
  Doctor,
  Lookup,
  PageResponse,
  StaffMember,
} from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** STAFF_READ: lets the user pick an existing staff member */
  canReadStaff: boolean;
  /** STAFF_WRITE: lets the user create the staff record as part of registering */
  canWriteStaff: boolean;
  onRegistered: (doctor: Doctor) => void;
};

export function RegisterDoctorDialog({ open, onOpenChange, ...rest }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Register doctor</DialogTitle>
          <DialogDescription>
            A doctor is a staff member with the employee type Doctor. Pick one who is not
            registered yet, or add a new staff member.
          </DialogDescription>
        </DialogHeader>
        {/* mounted only while open, so the form starts empty every time */}
        <RegisterForm {...rest} />
      </DialogContent>
    </Dialog>
  );
}

type Mode = "existing" | "new";

function RegisterForm({
  canReadStaff,
  canWriteStaff,
  onRegistered,
}: Omit<Props, "open" | "onOpenChange">) {
  const { doctors, loaded: doctorsLoaded } = useDoctors(true);

  const [staff, setStaff] = useState<StaffMember[] | null>(canReadStaff ? null : []);
  const [staffError, setStaffError] = useState<unknown>(null);
  const [lookups, setLookups] = useState<{
    departments: Department[];
    employmentTypes: Lookup[];
    employeeTypes: Lookup[];
  } | null>(null);
  const [lookupError, setLookupError] = useState<unknown>(null);

  const [chosenMode, setChosenMode] = useState<Mode | null>(null);
  const [staffId, setStaffId] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [jobTitle, setJobTitle] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [employmentTypeId, setEmploymentTypeId] = useState("");
  const [hireDate, setHireDate] = useState(() => todayIso());
  const [salary, setSalary] = useState("");
  const [speciality, setSpeciality] = useState("");
  const [fee, setFee] = useState("");

  // set once the staff record exists, so a retry only repeats the doctor step
  const [createdStaffId, setCreatedStaffId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  useEffect(() => {
    if (!canReadStaff) return;
    let cancelled = false;
    (async () => {
      try {
        const all: StaffMember[] = [];
        for (let page = 0; page < 20; page += 1) {
          const result = await api<PageResponse<StaffMember>>(`/api/staff?page=${page}&size=100`);
          all.push(...result.content);
          if (page + 1 >= result.totalPages) break;
        }
        if (!cancelled) setStaff(all);
      } catch (e) {
        if (!cancelled) {
          setStaffError(e);
          setStaff([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [canReadStaff]);

  useEffect(() => {
    if (!canWriteStaff) return;
    let cancelled = false;
    Promise.all([
      api<Department[]>("/api/departments"),
      api<Lookup[]>("/api/employment-types"),
      api<Lookup[]>("/api/employee-types"),
    ])
      .then(([departments, employmentTypes, employeeTypes]) => {
        if (!cancelled) setLookups({ departments, employmentTypes, employeeTypes });
      })
      .catch((e) => {
        if (!cancelled) setLookupError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [canWriteStaff]);

  const registeredStaffIds = new Set(doctors.map((d) => d.staffId));
  const eligible = (staff ?? []).filter(
    (s) =>
      s.employeeType.toLowerCase() === "doctor" &&
      s.status === "ACTIVE" &&
      !registeredStaffIds.has(s.staffId),
  );
  const ready = staff !== null && doctorsLoaded;

  const mode: Mode =
    chosenMode ?? (eligible.length === 0 && canWriteStaff ? "new" : "existing");
  const canChooseMode = canReadStaff && canWriteStaff;

  const feeValid = fee !== "" && Number(fee) >= 0;
  const detailsValid = speciality.trim() !== "" && feeValid;
  const newStaffValid =
    createdStaffId !== null ||
    (lookups !== null &&
      employeeId.trim() !== "" &&
      firstName.trim() !== "" &&
      lastName.trim() !== "" &&
      jobTitle.trim() !== "" &&
      departmentId !== "" &&
      employmentTypeId !== "" &&
      hireDate !== "" &&
      salary !== "" &&
      Number(salary) >= 0);
  const canSubmit =
    detailsValid && (mode === "existing" ? staffId !== "" : newStaffValid) && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      let targetStaffId = mode === "existing" ? Number(staffId) : createdStaffId;

      if (mode === "new" && targetStaffId === null) {
        const doctorType = lookups?.employeeTypes.find((t) => t.name.toLowerCase() === "doctor");
        if (!doctorType) {
          throw new ApiRequestError(0, "LOOKUP_MISSING", "The employee type Doctor was not found");
        }
        const staffRequest: CreateStaffRequest = {
          employeeId: employeeId.trim(),
          firstName: firstName.trim(),
          lastName: lastName.trim(),
          employeeTypeId: doctorType.id,
          employmentTypeId: Number(employmentTypeId),
          jobTitle: jobTitle.trim(),
          departmentId: Number(departmentId),
          hireDate,
          salary: Number(salary),
        };
        const created = await api<StaffMember>("/api/staff", {
          method: "POST",
          body: JSON.stringify(staffRequest),
        });
        targetStaffId = created.staffId;
        setCreatedStaffId(created.staffId);
      }

      const doctorRequest: CreateDoctorRequest = {
        staffId: targetStaffId as number,
        speciality: speciality.trim(),
        consultationFee: Number(fee),
      };
      const doctor = await api<Doctor>("/api/doctors", {
        method: "POST",
        body: JSON.stringify(doctorRequest),
      });
      toast.success(`${doctor.fullName} registered as a doctor`);
      onRegistered(doctor);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (!canReadStaff && !canWriteStaff) {
    return (
      <p className="text-sm text-muted-foreground">
        Registering a doctor needs access to staff records, which your account does not have.
      </p>
    );
  }

  if (!ready) return <p className="text-sm text-muted-foreground">Loading...</p>;

  const locked = createdStaffId !== null;

  return (
    <form onSubmit={submit} className="space-y-4">
      {canChooseMode && (
        <div className="flex gap-2" role="group" aria-label="Staff source">
          <Button
            type="button"
            size="sm"
            variant={mode === "existing" ? "default" : "outline"}
            aria-pressed={mode === "existing"}
            disabled={locked}
            onClick={() => setChosenMode("existing")}
          >
            Existing staff
          </Button>
          <Button
            type="button"
            size="sm"
            variant={mode === "new" ? "default" : "outline"}
            aria-pressed={mode === "new"}
            disabled={locked}
            onClick={() => setChosenMode("new")}
          >
            New staff member
          </Button>
        </div>
      )}

      <ErrorAlert error={staffError ?? lookupError} />

      {mode === "existing" && (
        <div className="space-y-1.5">
          <Label htmlFor="staff-pick">Staff member</Label>
          {eligible.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              No active staff with the employee type Doctor are waiting to be registered.
              {canWriteStaff ? " Choose New staff member to add one." : ""}
            </p>
          ) : (
            <Select value={staffId} onValueChange={setStaffId}>
              <SelectTrigger id="staff-pick" className="w-full">
                <SelectValue placeholder="Choose a staff member" />
              </SelectTrigger>
              <SelectContent>
                {eligible.map((s) => (
                  <SelectItem key={s.staffId} value={String(s.staffId)}>
                    {s.firstName} {s.lastName} ({s.employeeId})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      )}

      {mode === "new" && (
        <fieldset disabled={locked} className="space-y-4">
          {locked && (
            <p className="rounded-md border px-3 py-2 text-sm text-muted-foreground">
              The staff record was created (staff ID {createdStaffId}). Submit again to finish
              registering them as a doctor.
            </p>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="first-name">First name</Label>
              <Input
                id="first-name"
                maxLength={50}
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="last-name">Last name</Label>
              <Input
                id="last-name"
                maxLength={50}
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="employee-id">Employee ID</Label>
              <Input
                id="employee-id"
                maxLength={30}
                value={employeeId}
                onChange={(e) => setEmployeeId(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="job-title">Job title</Label>
              <Input
                id="job-title"
                maxLength={100}
                placeholder="For example Consultant physician"
                value={jobTitle}
                onChange={(e) => setJobTitle(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="department">Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger id="department" className="w-full">
                  <SelectValue placeholder="Choose a department" />
                </SelectTrigger>
                <SelectContent>
                  {lookups?.departments.map((d) => (
                    <SelectItem key={d.departmentId} value={String(d.departmentId)}>
                      {d.departmentName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="employment-type">Employment type</Label>
              <Select value={employmentTypeId} onValueChange={setEmploymentTypeId}>
                <SelectTrigger id="employment-type" className="w-full">
                  <SelectValue placeholder="Choose a type" />
                </SelectTrigger>
                <SelectContent>
                  {lookups?.employmentTypes.map((t) => (
                    <SelectItem key={t.id} value={String(t.id)}>
                      {t.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="hire-date">Hire date</Label>
              <Input
                id="hire-date"
                type="date"
                max={todayIso()}
                value={hireDate}
                onChange={(e) => setHireDate(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="salary">Salary (KES)</Label>
              <Input
                id="salary"
                type="number"
                min="0"
                step="0.01"
                value={salary}
                onChange={(e) => setSalary(e.target.value)}
              />
            </div>
          </div>
        </fieldset>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="speciality">Speciality</Label>
          <Input
            id="speciality"
            maxLength={100}
            placeholder="For example Cardiology"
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

      <ErrorAlert error={error} />

      <Button type="submit" disabled={!canSubmit}>
        {busy ? "Saving..." : "Register doctor"}
      </Button>
    </form>
  );
}
