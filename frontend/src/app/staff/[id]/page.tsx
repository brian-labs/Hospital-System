"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState, type ReactNode } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { dateOnly, money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Department, StaffMember, StaffRole } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function StaffMemberPage() {
  // useParams() needs a Suspense boundary: the id is only known at request time
  return (
    <Suspense fallback={null}>
      <StaffMemberRoute />
    </Suspense>
  );
}

function StaffMemberRoute() {
  const session = useSession();
  const params = useParams<{ id: string }>();
  if (!session) return null;
  return <StaffMemberView session={session} staffId={Number(params.id)} />;
}

function StaffMemberView({ session, staffId }: { session: Session; staffId: number }) {
  const validId = Number.isInteger(staffId) && staffId > 0;
  const canReadRoles = session.permissions.includes("ROLE_READ");
  const canReadDepartments = session.permissions.includes("DEPARTMENT_READ");

  const [member, setMember] = useState<StaffMember | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [roles, setRoles] = useState<StaffRole[] | null>(null);
  const [rolesError, setRolesError] = useState<unknown>(null);
  const [departments, setDepartments] = useState<Department[]>([]);

  useEffect(() => {
    if (!validId) return;
    let cancelled = false;
    api<StaffMember>(`/api/staff/${staffId}`)
      .then((loaded) => {
        if (!cancelled) {
          setMember(loaded);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [staffId, validId]);

  useEffect(() => {
    if (!validId || !canReadRoles) return;
    let cancelled = false;
    api<StaffRole[]>(`/api/roles/assignments/staff/${staffId}`)
      .then((list) => {
        if (!cancelled) setRoles(list);
      })
      .catch((e) => {
        if (!cancelled) setRolesError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [staffId, validId, canReadRoles]);

  useEffect(() => {
    if (!canReadDepartments) return;
    let cancelled = false;
    api<Department[]>("/api/departments")
      .then((list) => {
        if (!cancelled) setDepartments(list);
      })
      .catch(() => {
        // only used to show whether this person heads their department
      });
    return () => {
      cancelled = true;
    };
  }, [canReadDepartments]);

  const heads = member
    ? departments.find((d) => d.headOfDepartment === member.staffId)
    : undefined;

  function departmentName(id: number | null): string {
    if (id === null) return "All departments";
    return departments.find((d) => d.departmentId === id)?.departmentName ?? `Department #${id}`;
  }

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">
          {member ? `${member.firstName} ${member.lastName}` : "Staff member"}
        </h1>
        <Link href="/staff" className={buttonVariants({ variant: "outline" })}>
          All staff
        </Link>
      </div>

      {!validId && <p className="text-sm text-destructive">This is not a valid staff link.</p>}
      <ErrorAlert error={error} />
      {validId && !member && !error && (
        <p className="text-sm text-muted-foreground">Loading...</p>
      )}

      {member && (
        <Card className="bg-background">
          <CardContent className="pt-6">
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Detail label="Employee ID">
                <span className="font-mono">{member.employeeId}</span>
              </Detail>
              <Detail label="Job title">{member.jobTitle}</Detail>
              <Detail label="Department">
                {member.departmentName}
                {heads && (
                  <span className="ml-2 rounded-full bg-sky-50 px-2 py-0.5 text-xs font-medium text-sky-700 ring-1 ring-inset ring-sky-600/20">
                    Head
                  </span>
                )}
              </Detail>
              <Detail label="Status">
                <StatusBadge status={member.status} />
              </Detail>
              <Detail label="Employee type">{member.employeeType}</Detail>
              <Detail label="Employment type">{member.employmentType}</Detail>
              <Detail label="Hired">{dateOnly(member.hireDate)}</Detail>
              <Detail label="System login">
                {member.userId !== null ? "Has a login" : "No login"}
              </Detail>
              {member.salary !== null && <Detail label="Salary">{money(member.salary)}</Detail>}
            </dl>
          </CardContent>
        </Card>
      )}

      {member && canReadRoles && (
        <Card className="bg-background">
          <CardHeader>
            <CardTitle className="text-base">Roles</CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <ErrorAlert error={rolesError} />
            {!roles && !rolesError && (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
            {roles && roles.length === 0 && (
              <p className="text-sm text-muted-foreground">No active roles.</p>
            )}
            {roles && roles.length > 0 && (
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Role</TableHead>
                      <TableHead>Department</TableHead>
                      <TableHead>From</TableHead>
                      <TableHead>Until</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {roles.map((role) => (
                      <TableRow key={role.staffRoleId}>
                        <TableCell className="font-medium">{role.roleName}</TableCell>
                        <TableCell>{departmentName(role.departmentId)}</TableCell>
                        <TableCell>{dateOnly(role.validFrom)}</TableCell>
                        <TableCell>{role.validTo ? dateOnly(role.validTo) : "Ongoing"}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </AppShell>
  );
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-sm text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-medium">{children}</dd>
    </div>
  );
}
