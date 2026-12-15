"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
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

  const [departments, setDepartments] = useState<Department[] | null>(null);
  // staff are only needed for head names and headcounts, so a failure here is not fatal
  const [staff, setStaff] = useState<StaffMember[] | null>(null);
  const [error, setError] = useState<unknown>(null);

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
  }, [canReadStaff]);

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

  const columns = canReadStaff ? 4 : 2;

  return (
    <AppShell session={session}>
      <h1 className="text-2xl font-semibold">Departments</h1>

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Department</TableHead>
              <TableHead>Head of department</TableHead>
              {canReadStaff && <TableHead className="text-right">Staff</TableHead>}
              {canReadStaff && <TableHead />}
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
                  {canReadStaff && (
                    <TableCell className="text-right">
                      <Link
                        href={`/staff?departmentId=${department.departmentId}`}
                        className="text-sm underline-offset-4 hover:underline"
                      >
                        View staff
                      </Link>
                    </TableCell>
                  )}
                </TableRow>
              );
            })}
            {departments && sorted.length === 0 && (
              <TableRow>
                <TableCell colSpan={columns} className="text-muted-foreground">
                  No departments found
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
    </AppShell>
  );
}
