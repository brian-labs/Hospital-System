"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { DepartmentDialog } from "@/components/department-dialog";
import { DepartmentHeadDialog } from "@/components/department-head-dialog";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import type { Session } from "@/lib/session";
import type { Department, PageResponse, StaffMember } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function DepartmentsPage() {
  const session = useSession();
  if (!session) return null;
  return <DepartmentsView session={session} />;
}

function DepartmentsView({ session }: { session: Session }) {
  const canReadStaff = session.permissions.includes("STAFF_READ");
  const canWrite = session.permissions.includes("DEPARTMENT_WRITE");

  const [departments, setDepartments] = useState<Department[] | null>(null);
  // staff are only needed for head names and headcounts, so a failure here is not fatal
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  // null = closed, "new" = adding, a department = renaming it
  const [nameDialog, setNameDialog] = useState<Department | "new" | null>(null);
  const [headDialog, setHeadDialog] = useState<Department | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Department[]>("/api/departments")
      .then((list) => {
        if (!cancelled) setDepartments(list);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    if (canReadStaff) {
      api<PageResponse<StaffMember>>("/api/staff?size=200")
        .then((page) => {
          if (!cancelled) setStaff(page.content);
        })
        .catch(() => {
          // names and counts just stay blank
        });
    }
    return () => {
      cancelled = true;
    };
  }, [canReadStaff, reloadKey]);

  const sorted = [...(departments ?? [])].sort((a, b) =>
    a.departmentName.localeCompare(b.departmentName),
  );

  function headName(department: Department): string {
    if (department.headOfDepartment === null) return "Not assigned";
    const head = staff?.find((s) => s.staffId === department.headOfDepartment);
    if (head) return `${head.firstName} ${head.lastName}`;
    return canReadStaff && staff ? `Staff #${department.headOfDepartment}` : "Assigned";
  }

  function headcount(department: Department): number | null {
    if (!staff) return null;
    return staff.filter((s) => s.departmentId === department.departmentId).length;
  }

  // the action column holds "View staff" and, with DEPARTMENT_WRITE, Rename and Set head
  const hasActions = canReadStaff || canWrite;
  const columns = 2 + (canReadStaff ? 1 : 0) + (hasActions ? 1 : 0);

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Departments</h1>
        {canWrite && <Button onClick={() => setNameDialog("new")}>Add department</Button>}
      </div>

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Department</TableHead>
              <TableHead>Head of department</TableHead>
              {canReadStaff && <TableHead className="text-right">Staff</TableHead>}
              {hasActions && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {sorted.map((department) => {
              const count = headcount(department);
              return (
                <TableRow key={department.departmentId}>
                  <TableCell className="font-medium">{department.departmentName}</TableCell>
                  <TableCell>{headName(department)}</TableCell>
                  {canReadStaff && (
                    <TableCell className="text-right">{count ?? ""}</TableCell>
                  )}
                  {hasActions && (
                    <TableCell className="text-right">
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {canReadStaff && (
                          <Link
                            href={`/staff?departmentId=${department.departmentId}`}
                            className="text-sm underline-offset-4 hover:underline"
                          >
                            View staff
                          </Link>
                        )}
                        {canWrite && (
                          <>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label={`Rename ${department.departmentName}`}
                              onClick={() => setNameDialog(department)}
                            >
                              Rename
                            </Button>
                            {staff && (
                              <Button
                                variant="outline"
                                size="sm"
                                aria-label={`Set head of ${department.departmentName}`}
                                onClick={() => setHeadDialog(department)}
                              >
                                Set head
                              </Button>
                            )}
                          </>
                        )}
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
            {departments && sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns} className="text-muted-foreground">
                  {canWrite
                    ? "No departments yet. Use Add department to create one."
                    : "No departments found"}
                </TableCell>
              </TableRow>
            )}
            {!departments && !error && (
              <TableRow>
                <TableCell colSpan={columns} className="text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {canWrite && (
        <DepartmentDialog
          // a new key per target gives each department its own clean form
          key={nameDialog === null ? "closed" : nameDialog === "new" ? "new" : nameDialog.departmentId}
          open={nameDialog !== null}
          onOpenChange={(open) => {
            if (!open) setNameDialog(null);
          }}
          department={nameDialog === "new" ? null : nameDialog}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      )}

      {canWrite && staff && headDialog && (
        <DepartmentHeadDialog
          key={headDialog.departmentId}
          open
          onOpenChange={(open) => {
            if (!open) setHeadDialog(null);
          }}
          department={headDialog}
          staff={staff}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      )}
    </AppShell>
  );
}
