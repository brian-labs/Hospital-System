"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useMemo, useState } from "react";
import { Search, Users, Building2, ArrowRight } from "lucide-react";

import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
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
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Department, PageResponse, StaffMember } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 200;

export default function StaffPage() {
  return (
    <Suspense fallback={null}>
      <StaffPageRoute />
    </Suspense>
  );
}

function StaffPageRoute() {
  const session = useSession();
  const fromUrl = useSearchParams().get("departmentId") ?? "";

  if (!session) return null;

  return (
    <StaffList
      key={fromUrl}
      session={session}
      initialDepartment={fromUrl}
    />
  );
}

function StaffList({
  session,
  initialDepartment,
}: {
  session: Session;
  initialDepartment: string;
}) {
  const canReadDepartments = session.permissions.includes("DEPARTMENT_READ");

  const [departmentId, setDepartmentId] = useState(initialDepartment);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [data, setData] = useState<PageResponse<StaffMember> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [query, setQuery] = useState("");

  useEffect(() => {
    if (!canReadDepartments) return;

    let cancelled = false;

    api<Department[]>("/api/departments")
      .then((list) => {
        if (!cancelled) setDepartments(list);
      })
      .catch(() => {
        // Department filtering remains optional.
      });

    return () => {
      cancelled = true;
    };
  }, [canReadDepartments]);

  useEffect(() => {
    let cancelled = false;

    const params = new URLSearchParams({
      size: String(PAGE_SIZE),
    });

    if (departmentId) {
      params.set("departmentId", departmentId);
    }

    api<PageResponse<StaffMember>>(`/api/staff?${params.toString()}`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });

    return () => {
      cancelled = true;
    };
  }, [departmentId]);

const members = useMemo(() => data?.content ?? [], [data]);

  const showSalary = members.some((member) => member.salary !== null);

  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();

    return members.filter((member) => {
      if (!needle) return true;

      const fullName = `${member.firstName} ${member.lastName}`.toLowerCase();

      return (
        fullName.includes(needle) ||
        member.employeeId.toLowerCase().includes(needle) ||
        member.jobTitle.toLowerCase().includes(needle)
      );
    });
  }, [members, query]);

  const columns = 6 + (showSalary ? 1 : 0);

  const selectedDepartment = departments.find(
    (department) => String(department.departmentId) === departmentId,
  );

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              Organization
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Staff directory
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              View hospital employees, their roles, departments and employment status.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Staff members</p>
              <Users className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {data?.totalElements ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {departmentId
                ? "Employees in the selected department"
                : "Employees across the hospital"}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">Departments</p>
              <Building2 className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {canReadDepartments ? departments.length || "—" : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Registered hospital departments
            </p>
          </Card>
        </div>

        <ErrorAlert error={error} />

        <Card className="overflow-hidden bg-background">
          <div className="flex flex-col gap-4 border-b p-4">
            <div>
              <h2 className="font-semibold">Employee records</h2>
              <p className="mt-1 text-sm text-muted-foreground">
                {data
                  ? `Showing ${shown.length} of ${members.length} loaded employees`
                  : "Loading employee information"}
              </p>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search name, employee ID or job title..."
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  className="pl-9"
                />
              </div>

              {canReadDepartments && (
                <select
                  aria-label="Filter by department"
                  value={departmentId}
                  onChange={(event) => {
                    setData(null);
                    setDepartmentId(event.target.value);
                  }}
                  className="h-10 rounded-md border border-input bg-background px-3 text-sm sm:w-64"
                >
                  <option value="">All departments</option>
                  {[...departments]
                    .sort((a, b) =>
                      a.departmentName.localeCompare(b.departmentName),
                    )
                    .map((department) => (
                      <option
                        key={department.departmentId}
                        value={department.departmentId}
                      >
                        {department.departmentName}
                      </option>
                    ))}
                </select>
              )}
            </div>

            {selectedDepartment && (
              <p className="text-sm text-muted-foreground">
                Department filter:{" "}
                <span className="font-medium text-foreground">
                  {selectedDepartment.departmentName}
                </span>
              </p>
            )}
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Employee</TableHead>
                  <TableHead>Employee ID</TableHead>
                  <TableHead>Job title</TableHead>
                  <TableHead>Department</TableHead>
                  <TableHead>Type</TableHead>
                  {showSalary && (
                    <TableHead className="text-right">Salary</TableHead>
                  )}
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>

              <TableBody>
                {shown.map((member) => (
                  <TableRow key={member.staffId}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold">
                          {member.firstName.charAt(0)}
                          {member.lastName.charAt(0)}
                        </div>

                        <Link
                          href={`/staff/${member.staffId}`}
                          className="font-medium hover:text-primary hover:underline"
                        >
                          {member.firstName} {member.lastName}
                        </Link>
                      </div>
                    </TableCell>

                    <TableCell className="font-mono text-sm">
                      {member.employeeId}
                    </TableCell>

                    <TableCell>{member.jobTitle}</TableCell>
                    <TableCell>{member.departmentName}</TableCell>
                    <TableCell>{member.employeeType}</TableCell>

                    {showSalary && (
                      <TableCell className="text-right tabular-nums">
                        {member.salary !== null ? money(member.salary) : "—"}
                      </TableCell>
                    )}

                    <TableCell>
                      <StatusBadge status={member.status} />
                    </TableCell>

                    <TableCell className="text-right">
                      <Link
                        href={`/staff/${member.staffId}`}
                        aria-label={`View ${member.firstName} ${member.lastName}`}
                        className="inline-flex items-center gap-1 text-sm text-primary hover:underline"
                      >
                        View
                        <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}

                {data && shown.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={columns + 1}
                      className="h-32 text-center text-muted-foreground"
                    >
                      {query.trim()
                        ? `No staff match "${query.trim()}".`
                        : "No staff found in this department."}
                    </TableCell>
                  </TableRow>
                )}

                {!data && !error && (
                  <TableRow>
                    <TableCell
                      colSpan={columns + 1}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Loading staff records...
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {data && data.totalElements > data.content.length && (
          <p className="text-sm text-muted-foreground">
            Showing the first {data.content.length} of {data.totalElements} staff.
            Use the department filter to narrow the results.
          </p>
        )}
      </div>
    </AppShell>
  );
}
