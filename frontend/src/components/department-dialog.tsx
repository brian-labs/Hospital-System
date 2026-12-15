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
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type { Department, DepartmentRequest } from "@/lib/types";

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null adds a new department; a department renames it */
  department: Department | null;
  onSaved: (saved: Department) => void;
};

export function DepartmentDialog({ open, onOpenChange, department, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{department ? "Rename department" : "Add department"}</DialogTitle>
          <DialogDescription>
            {department
              ? "Staff keep their place in the department; only the name changes."
              : "Staff are placed in a department when they are added."}
          </DialogDescription>
        </DialogHeader>
        {/* mounted only while open, so every opening starts from a clean form */}
        <DepartmentForm
          department={department}
          onSaved={(saved) => {
            onSaved(saved);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function DepartmentForm({
  department,
  onSaved,
}: {
  department: Department | null;
  onSaved: (saved: Department) => void;
}) {
  const [name, setName] = useState(department?.departmentName ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const trimmed = name.trim();
  const unchanged = department !== null && trimmed === department.departmentName;
  const canSubmit = trimmed !== "" && !unchanged && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const body: DepartmentRequest = { departmentName: trimmed };
      const saved = department
        ? await api<Department>(`/api/departments/${department.departmentId}`, {
            method: "PUT",
            body: JSON.stringify(body),
          })
        : await api<Department>("/api/departments", {
            method: "POST",
            body: JSON.stringify(body),
          });
      toast.success(department ? "Department renamed" : `${saved.departmentName} added`);
      onSaved(saved);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="department-name">Department name</Label>
        <Input
          id="department-name"
          maxLength={100}
          placeholder="For example Radiology"
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <ErrorAlert error={error} />

      <Button type="submit" disabled={!canSubmit}>
        {busy ? "Saving..." : department ? "Save name" : "Add department"}
      </Button>
    </form>
  );
}
