"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  Building2,
  Search,
  Users,
  UserRound,
  ArrowRight,
} from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { DepartmentDialog } from "@/components/department-dialog";
import { DepartmentHeadDialog } from "@/components/department-head-dialog";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import type { Session } from "@/lib/session";
import type { Department, PageResponse, StaffMember } from "@/lib/types";
import { api } from "@/lib/api";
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
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");

  const [nameDialog, setNameDialog] = useState<Department | "new" | null>(null);
  const [headDialog, setHeadDialog] = useState<Department | null>(null);

  useEffect(() => {
    let cancelled = false;

    api<Department[]>("/api/departments")
      .then((list) => {
        if (!cancelled) {
          setDepartments(list);
          setError(null);
        }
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
          // Department data remains usable if staff information is unavailable.
        });
    }

    return () => {
      cancelled = true;
    };
  }, [canReadStaff, reloadKey]);

  const sorted = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return [...(departments ?? [])]
      .filter((department) =>
        department.departmentName.toLowerCase().includes(needle),
      )
      .sort((a, b) =>
        a.departmentName.localeCompare(b.departmentName),
      );
  }, [departments, query]);

  function getHead(department: Department): StaffMember | undefined {
    if (department.headOfDepartment === null) return undefined;

    return staff?.find(
      (member) => member.staffId === department.headOfDepartment,
    );
  }

  function headName(department: Department): string {
    if (department.headOfDepartment === null) return "Not assigned";

    const head = getHead(department);

    if (head) return `${head.firstName} ${head.lastName}`;

    return canReadStaff && staff
      ? `Staff #${department.headOfDepartment}`
      : "Assigned";
  }

  function headcount(department: Department): number | null {
    if (!staff) return null;

    return staff.filter(
      (member) => member.departmentId === department.departmentId,
    ).length;
  }

  const totalStaff = staff?.length ?? null;
  const assignedHeads = departments?.filter(
    (department) => department.headOfDepartment !== null,
  ).length ?? 0;

  const hasActions = canReadStaff || canWrite;
  const columns = 2 + (canReadStaff ? 1 : 0) + (hasActions ? 1 : 0);

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Building2 className="h-4 w-4" />
              Organization
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Departments
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Manage hospital departments, department heads, and staff allocation.
            </p>
          </div>

          {canWrite && (
            <Button onClick={() => setNameDialog("new")}>
              Add department
            </Button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Total departments
              </p>
              <Building2 className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold">
              {departments?.length ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Registered hospital departments
            </p>
          </Card>

          {canReadStaff && (
            <Card className="p-4">
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  Total staff
                </p>
                <Users className="h-5 w-5 text-muted-foreground" />
              </div>
              <p className="mt-3 text-2xl font-semibold">
                {totalStaff ?? "—"}
              </p>
              <p className="mt-1 text-xs text-muted-foreground">
                Staff across the hospital
              </p>
            </Card>
          )}

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Assigned department heads
              </p>
              <UserRound className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold">
              {departments ? assignedHeads : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Departments with an assigned head
            </p>
          </Card>
        </div>

        <ErrorAlert error={error} />

        <Card className="overflow-hidden bg-background">
          <div className="flex flex-col gap-3 border-b p-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="font-semibold">Department directory</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {departments
                  ? `${sorted.length} of ${departments.length} departments`
                  : "Loading department information"}
              </p>
            </div>

            <div className="relative w-full sm:max-w-xs">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search departments..."
                className="pl-9"
              />
            </div>
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Department</TableHead>
                  <TableHead>Department head</TableHead>
                  {canReadStaff && (
                    <TableHead className="text-right">Staff members</TableHead>
                  )}
                  {hasActions && (
                    <TableHead className="text-right">Actions</TableHead>
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {sorted.map((department) => {
                  const count = headcount(department);
                  const assigned = department.headOfDepartment !== null;
                  const head = getHead(department);

                  return (
                    <TableRow key={department.departmentId}>
                      <TableCell>
                        <div className="flex items-center gap-3">
                          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                            <Building2 className="h-4 w-4 text-muted-foreground" />
                          </div>
                          <div>
                            <p className="font-medium">
                              {department.departmentName}
                            </p>
                            <p className="text-xs text-muted-foreground">
                              Department #{department.departmentId}
                            </p>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell>
                        <div className="flex items-center gap-2">
                          <span
                            className={`h-2 w-2 rounded-full ${
                              assigned
                                ? "bg-emerald-500"
                                : "bg-muted-foreground/40"
                            }`}
                          />

                          {head ? (
                            <Link
                              href={`/staff/${head.staffId}`}
                              className="text-sm font-medium hover:text-primary hover:underline"
                            >
                              {head.firstName} {head.lastName}
                            </Link>
                          ) : (
                            <span className="text-sm">
                              {headName(department)}
                            </span>
                          )}
                        </div>
                      </TableCell>

                      {canReadStaff && (
                        <TableCell className="text-right tabular-nums">
                          {count ?? "—"}
                        </TableCell>
                      )}

                      {hasActions && (
                        <TableCell>
                          <div className="flex flex-wrap items-center justify-end gap-2">
                            {canReadStaff && (
                              <Link
                                href={`/staff?departmentId=${department.departmentId}`}
                                className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                              >
                                View staff
                                <ArrowRight className="h-3.5 w-3.5" />
                              </Link>
                            )}

                            {canWrite && (
                              <>
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setNameDialog(department)}
                                >
                                  Rename
                                </Button>

                                {staff && (
                                  <Button
                                    variant="outline"
                                    size="sm"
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
                    <TableCell
                      colSpan={columns}
                      className="h-32 text-center text-muted-foreground"
                    >
                      {query.trim()
                        ? "No departments match your search."
                        : canWrite
                          ? "No departments yet. Add your first department."
                          : "No departments found."}
                    </TableCell>
                  </TableRow>
                )}

                {!departments && !error && (
                  <TableRow>
                    <TableCell
                      colSpan={columns}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Loading departments...
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>
      </div>

      {canWrite && (
        <DepartmentDialog
          key={
            nameDialog === null
              ? "closed"
              : nameDialog === "new"
                ? "new"
                : nameDialog.departmentId
          }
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
