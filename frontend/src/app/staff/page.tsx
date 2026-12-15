"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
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
  // useSearchParams needs a Suspense boundary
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
        // The filter just stays empty.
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

    api<PageResponse<StaffMember>>(
      `/api/staff?${params.toString()}`
    )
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

  const members = data?.content ?? [];

  // The salary column appears only when the API actually sent salaries.
  const showSalary = members.some((m) => m.salary !== null);
  const columns = showSalary ? 7 : 6;

  const needle = query.trim().toLowerCase();

  const shown = members.filter(
    (m) =>
      needle === "" ||
      `${m.firstName} ${m.lastName}`.toLowerCase().includes(needle) ||
      m.employeeId.toLowerCase().includes(needle) ||
      m.jobTitle.toLowerCase().includes(needle)
  );

  const selectClass =
    "h-9 rounded-md border border-input bg-background px-3 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50";

  return (
    <AppShell session={session}>
      <h1 className="text-2xl font-semibold">Staff</h1>

      <div className="flex flex-wrap gap-2">
        <Input
          placeholder="Search by name, employee ID or job title"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          className="max-w-sm"
        />

        {canReadDepartments && (
          <select
            aria-label="Department"
            value={departmentId}
            onChange={(e) => {
              setData(null);
              setDepartmentId(e.target.value);
            }}
            className={selectClass}
          >
            <option value="">All departments</option>

            {[...departments]
              .sort((a, b) =>
                a.departmentName.localeCompare(b.departmentName)
              )
              .map((d) => (
                <option key={d.departmentId} value={d.departmentId}>
                  {d.departmentName}
                </option>
              ))}
          </select>
        )}
      </div>

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Name</TableHead>
              <TableHead>Employee ID</TableHead>
              <TableHead>Job title</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Type</TableHead>
              {showSalary && (
                <TableHead className="text-right">Salary</TableHead>
              )}
              <TableHead>Status</TableHead>
            </TableRow>
          </TableHeader>

          <TableBody>
            {shown.map((member) => (
              <TableRow key={member.staffId}>
                <TableCell className="font-medium">
                  <Link
                    href={`/staff/${member.staffId}`}
                    className="hover:underline"
                  >
                    {member.firstName} {member.lastName}
                  </Link>
                </TableCell>

                <TableCell className="font-mono">
                  {member.employeeId}
                </TableCell>

                <TableCell>{member.jobTitle}</TableCell>
                <TableCell>{member.departmentName}</TableCell>
                <TableCell>{member.employeeType}</TableCell>

                {showSalary && (
                  <TableCell className="text-right">
                    {member.salary !== null ? money(member.salary) : ""}
                  </TableCell>
                )}

                <TableCell>
                  <StatusBadge status={member.status} />
                </TableCell>
              </TableRow>
            ))}

            {data && shown.length === 0 && (
              <TableRow>
                <TableCell
                  colSpan={columns}
                  className="text-muted-foreground"
                >
                  {needle
                    ? `No staff match "${query.trim()}"`
                    : "No staff found"}
                </TableCell>
              </TableRow>
            )}

            {!data && !error && (
              <TableRow>
                <TableCell
                  colSpan={columns}
                  className="text-muted-foreground"
                >
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {data && data.totalElements > data.content.length && (
        <p className="text-sm text-muted-foreground">
          Showing the first {data.content.length} of {data.totalElements} staff.
          Pick a department to narrow the list.
        </p>
      )}
    </AppShell>
  );
}
