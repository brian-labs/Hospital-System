"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  FileText,
  Search,
  Receipt,
  Wallet,
  ArrowRight,
  Filter,
} from "lucide-react";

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
import type {
  InvoiceState,
  InvoiceSummary,
  PageResponse,
  Patient,
} from "@/lib/types";
import type { Session } from "@/lib/session";
import { useSession } from "@/lib/useSession";

const STATUSES: InvoiceState[] = [
  "UNPAID",
  "PARTIALLY_PAID",
  "PAID",
  "CANCELLED",
];

export default function InvoicesPage() {
  const session = useSession();

  if (!session) return null;

  return <InvoicesView session={session} />;
}

function InvoicesView({ session }: { session: Session }) {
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

    const params = new URLSearchParams({
      page: String(page),
      size: "20",
    });

    if (status) params.set("status", status);
    if (patientId !== undefined) {
      params.set("patientId", String(patientId));
    }

    api<PageResponse<InvoiceSummary>>(
      `/api/invoices?${params.toString()}`,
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
  }, [status, patientId, page]);

  function chooseStatus(next: InvoiceState | null) {
    setPage(0);
    setStatus(next);
  }

  const invoices = data?.content ?? [];

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <Receipt className="h-4 w-4" />
              Finance
            </div>
            <h1 className="mt-1 text-2xl font-semibold tracking-tight">
              Invoices
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Review patient invoices, monitor payment status, and open invoice records.
            </p>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Invoices on this page
              </p>
              <FileText className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {data?.totalElements ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {status ? statusLabel(status) : "All invoice statuses"}
            </p>
          </Card>

          <Card className="p-4">
            <div className="flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Current page
              </p>
              <Wallet className="h-5 w-5 text-muted-foreground" />
            </div>
            <p className="mt-3 text-2xl font-semibold tabular-nums">
              {data ? `${data.page + 1} / ${Math.max(data.totalPages, 1)}` : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              20 invoices per page
            </p>
          </Card>
        </div>

        <ErrorAlert error={error} />

        <Card className="overflow-hidden bg-background">
          <div className="space-y-4 border-b p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">Invoice register</h2>
                <p className="mt-1 text-sm text-muted-foreground">
                  {data
                    ? `Showing ${invoices.length} invoices`
                    : "Loading invoice records"}
                </p>
              </div>

              <div className="flex items-center gap-2 text-sm text-muted-foreground">
                <Filter className="h-4 w-4" />
                Filters
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Button
                size="sm"
                variant={status === null ? "default" : "outline"}
                onClick={() => chooseStatus(null)}
              >
                All
              </Button>

              {STATUSES.map((item) => (
                <Button
                  key={item}
                  size="sm"
                  variant={status === item ? "default" : "outline"}
                  onClick={() => chooseStatus(item)}
                >
                  {statusLabel(item)}
                </Button>
              ))}
            </div>

            {canFilterByPatient && !patient && !choosingPatient && (
              <Button
                size="sm"
                variant="outline"
                onClick={() => setChoosingPatient(true)}
              >
                <Search className="mr-2 h-4 w-4" />
                Filter by patient
              </Button>
            )}

            {canFilterByPatient && choosingPatient && !patient && (
              <div className="space-y-3 rounded-lg border bg-muted/20 p-4">
                <div>
                  <p className="font-medium">Select a patient</p>
                  <p className="text-sm text-muted-foreground">
                    Show invoices belonging to a specific patient.
                  </p>
                </div>

                <PatientPicker
                  onSelect={(selected) => {
                    setPage(0);
                    setPatient(selected);
                    setChoosingPatient(false);
                  }}
                />

                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setChoosingPatient(false)}
                >
                  Cancel
                </Button>
              </div>
            )}

            {patient && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border bg-muted/20 p-3">
                <div>
                  <p className="text-xs text-muted-foreground">
                    Filtering invoices for
                  </p>
                  <p className="font-medium">{patient.fullName}</p>
                  <p className="font-mono text-xs text-muted-foreground">
                    {patient.mrn} · {patient.phone}
                  </p>
                </div>

                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setPage(0);
                    setPatient(null);
                  }}
                >
                  Clear patient
                </Button>
              </div>
            )}
          </div>

          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Patient</TableHead>
                  <TableHead>Invoice date</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>

              <TableBody>
                {invoices.map((invoice) => (
                  <TableRow key={invoice.invoiceId}>
                    <TableCell>
                      <div className="flex items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border bg-muted/40">
                          <FileText className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <span className="font-mono font-medium">
                          #{invoice.invoiceId}
                        </span>
                      </div>
                    </TableCell>

                    <TableCell>
                      <Link
                        href={`/patients/${invoice.patientId}`}
                        className="font-medium hover:text-primary hover:underline"
                      >
                        {invoice.patientName ??
                          `Patient #${invoice.patientId}`}
                      </Link>

                      {invoice.patientMrn && (
                        <div className="font-mono text-xs text-muted-foreground">
                          {invoice.patientMrn}
                        </div>
                      )}
                    </TableCell>

                    <TableCell className="whitespace-nowrap">
                      {dateTime(invoice.invoiceDate)}
                    </TableCell>

                    <TableCell className="text-right font-medium tabular-nums">
                      {money(invoice.netAmount)}
                    </TableCell>

                    <TableCell>
                      <StatusBadge status={invoice.status} />
                    </TableCell>

                    <TableCell className="text-right">
                      <Link
                        href={`/invoices/${invoice.invoiceId}`}
                        className={buttonVariants({
                          variant: "outline",
                          size: "sm",
                        })}
                      >
                        Open
                        <ArrowRight className="ml-2 h-3.5 w-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}

                {data && invoices.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-32 text-center text-muted-foreground"
                    >
                      No invoices found for the selected filters.
                    </TableCell>
                  </TableRow>
                )}

                {!data && !error && (
                  <TableRow>
                    <TableCell
                      colSpan={6}
                      className="h-32 text-center text-muted-foreground"
                    >
                      Loading invoice records...
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {data && data.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-muted-foreground">
              Page {data.page + 1} of {data.totalPages}
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((current) => current - 1)}
              >
                Previous
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= data.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next
              </Button>
            </div>
          </div>
        )}
      </div>
    </AppShell>
  );
}
