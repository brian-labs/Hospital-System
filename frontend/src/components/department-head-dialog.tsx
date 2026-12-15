"use client";

import { useState, type FormEvent } from "react";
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
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import type { Department, StaffMember } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  department: Department;
  /** everyone loaded on the page; only this department's active staff are offered */
  staff: StaffMember[];
  onSaved: (saved: Department) => void;
};

export function DepartmentHeadDialog({ open, onOpenChange, department, staff, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Head of {department.departmentName}</DialogTitle>
          <DialogDescription>
            The head must be an active staff member who works in this department.
          </DialogDescription>
        </DialogHeader>
        {/* mounted only while open, so every opening starts from the current head */}
        <HeadForm
          department={department}
          staff={staff}
          onSaved={(saved) => {
            onSaved(saved);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function HeadForm({
  department,
  staff,
  onSaved,
}: {
  department: Department;
  staff: StaffMember[];
  onSaved: (saved: Department) => void;
}) {
  const eligible = staff
    .filter((s) => s.departmentId === department.departmentId && s.status === "ACTIVE")
    .sort((a, b) => `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`));

  const [staffId, setStaffId] = useState(
    department.headOfDepartment !== null ? String(department.headOfDepartment) : "",
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const unchanged = staffId === String(department.headOfDepartment ?? "");
  const canSubmit = staffId !== "" && !unchanged && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const saved = await api<Department>(
        `/api/departments/${department.departmentId}/head/${staffId}`,
        { method: "PUT" },
      );
      toast.success("Head of department updated");
      onSaved(saved);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  if (eligible.length === 0) {
    return (
      <p className="text-sm text-muted-foreground">
        No active staff work in this department yet. Add staff to it first.
      </p>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="head-pick">Staff member</Label>
        <Select value={staffId} onValueChange={setStaffId}>
          <SelectTrigger id="head-pick" className="w-full">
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
      </div>

      <ErrorAlert error={error} />

      <Button type="submit" disabled={!canSubmit}>
        {busy ? "Saving..." : "Set head"}
      </Button>
    </form>
  );
}
