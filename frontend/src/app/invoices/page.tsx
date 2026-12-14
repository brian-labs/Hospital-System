"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { PatientPicker } from "@/components/patient-picker";
import { StatusBadge, statusLabel } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import { dateTime, money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { InvoiceState, InvoiceSummary, PageResponse, Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const STATUSES: InvoiceState[] = ["UNPAID", "PARTIALLY_PAID", "PAID", "CANCELLED"];

export default function InvoicesPage() {
  const session = useSession();
  if (!session) return null;
  return <InvoicesView session={session} />;
}

function InvoicesView({ session }: { session: Session }) {
  // only staff who may read patients get the patient filter (the accountant does not)
  const canFilterByPatient = session.permissions.includes("PATIENT_READ");

  const [status, setStatus] = useState<InvoiceState | null>(null);
  const [patient, setPatient] = useState<Patient | null>(null);
  const [choosingPatient, setChoosingPatient] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<PageResponse<InvoiceSummary> | null>(null);
  const [error, setError] = useState<unknown>(null);

  const patientId = patient?.patientId;

  useEffect(() => {
    let cancelled = false;
    const params = new URLSearchParams({ page: String(page), size: "20" });
    if (status) params.set("status", status);
    if (patientId !== undefined) params.set("patientId", String(patientId));

    api<PageResponse<InvoiceSummary>>(`/api/invoices?${params.toString()}`)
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
  }, [status, patientId, page]);

  function chooseStatus(next: InvoiceState | null) {
    setPage(0);
    setStatus(next);
  }

  return (
    <AppShell session={session}>
      <h1 className="text-2xl font-semibold">Invoices</h1>

      <div className="flex flex-wrap items-center gap-2">
        <Button
          size="sm"
          variant={status === null ? "default" : "outline"}
          onClick={() => chooseStatus(null)}
        >
          All
        </Button>
        {STATUSES.map((s) => (
          <Button
            key={s}
            size="sm"
            variant={status === s ? "default" : "outline"}
            onClick={() => chooseStatus(s)}
          >
            {statusLabel(s)}
          </Button>
        ))}
        {canFilterByPatient && !patient && !choosingPatient && (
          <Button
            size="sm"
            variant="ghost"
            className="ml-auto"
            onClick={() => setChoosingPatient(true)}
          >
            Filter by patient
          </Button>
        )}
      </div>

      {canFilterByPatient && choosingPatient && !patient && (
        <Card className="space-y-2 bg-background p-4">
          <PatientPicker
            onSelect={(selected) => {
              setPage(0);
              setPatient(selected);
              setChoosingPatient(false);
            }}
          />
          <Button size="sm" variant="ghost" onClick={() => setChoosingPatient(false)}>
            Cancel
          </Button>
        </Card>
      )}

      {patient && (
        <div className="flex items-center justify-between rounded-md border bg-background px-3 py-2">
          <div>
            <div className="font-medium">{patient.fullName}</div>
            <div className="font-mono text-xs text-muted-foreground">
              {patient.mrn} · {patient.phone}
            </div>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => {
              setPage(0);
              setPatient(null);
            }}
          >
            Clear
          </Button>
        </div>
      )}

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Invoice</TableHead>
              <TableHead>Patient</TableHead>
              <TableHead>Date</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead>Status</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.content.map((invoice) => (
              <TableRow key={invoice.invoiceId}>
                <TableCell className="font-mono">#{invoice.invoiceId}</TableCell>
                <TableCell>
                  <div className="font-medium">
                    {invoice.patientName ?? `Patient #${invoice.patientId}`}
                  </div>
                  {invoice.patientMrn && (
                    <div className="font-mono text-xs text-muted-foreground">
                      {invoice.patientMrn}
                    </div>
                  )}
                </TableCell>
                <TableCell>{dateTime(invoice.invoiceDate)}</TableCell>
                <TableCell className="text-right">{money(invoice.netAmount)}</TableCell>
                <TableCell>
                  <StatusBadge status={invoice.status} />
                </TableCell>
                <TableCell>
                  <Link
                    href={`/invoices/${invoice.invoiceId}`}
                    className={buttonVariants({ variant: "outline", size: "sm" })}
                  >
                    Open
                  </Link>
                </TableCell>
              </TableRow>
            ))}
            {data && data.content.length === 0 && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  No invoices found
                </TableCell>
              </TableRow>
            )}
            {!data && !error && (
              <TableRow>
                <TableCell colSpan={6} className="text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm text-muted-foreground">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {data.page + 1} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}
    </AppShell>
  );
}
