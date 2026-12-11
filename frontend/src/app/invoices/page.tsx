"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { PatientPicker } from "@/components/patient-picker";
import { StatusBadge } from "@/components/status-badge";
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
import type { InvoiceSummary, PageResponse, Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function InvoicesPage() {
  const session = useSession();
  const [patient, setPatient] = useState<Patient | null>(null);
  const [invoices, setInvoices] = useState<InvoiceSummary[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  const patientId = patient?.patientId;

  useEffect(() => {
    if (patientId === undefined) return;
    let cancelled = false;

    api<PageResponse<InvoiceSummary>>(`/api/invoices?patientId=${patientId}&size=50`)
      .then((page) => {
        if (!cancelled) {
          setInvoices(page.content);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });

    return () => {
      cancelled = true;
    };
  }, [patientId]);

  if (!session) return null;

  return (
    <AppShell session={session}>
      <h1 className="text-2xl font-semibold">Invoices</h1>

      {!patient ? (
        <Card className="space-y-2 bg-background p-4">
          <p className="text-sm text-muted-foreground">Find a patient to see their invoices.</p>
          <PatientPicker
            onSelect={(selected) => {
              setInvoices(null);
              setError(null);
              setPatient(selected);
            }}
          />
        </Card>
      ) : (
        <>
          <div className="flex items-center justify-between rounded-md border bg-background px-3 py-2">
            <div>
              <div className="font-medium">{patient.fullName}</div>
              <div className="font-mono text-xs text-muted-foreground">
                {patient.mrn} · {patient.phone}
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setPatient(null)}>
              Change
            </Button>
          </div>

          <ErrorAlert error={error} />

          <Card className="overflow-x-auto bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Invoice</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead />
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoices?.map((invoice) => (
                  <TableRow key={invoice.invoiceId}>
                    <TableCell className="font-mono">#{invoice.invoiceId}</TableCell>
                    <TableCell>{dateTime(invoice.invoiceDate)}</TableCell>
                    <TableCell>{money(invoice.netAmount)}</TableCell>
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
                {invoices && invoices.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      No invoices for this patient
                    </TableCell>
                  </TableRow>
                )}
                {!invoices && !error && (
                  <TableRow>
                    <TableCell colSpan={5} className="text-muted-foreground">
                      Loading...
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </Card>
        </>
      )}
    </AppShell>
  );
}
