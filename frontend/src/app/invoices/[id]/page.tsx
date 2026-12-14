"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Suspense, useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { StatusBadge } from "@/components/status-badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import { dateTime, money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { Invoice, InvoiceStatement, PaymentMethod } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function InvoicePage() {
  // useParams() needs a Suspense boundary: the id is only known at request time
  return (
    <Suspense fallback={null}>
      <InvoicePageRoute />
    </Suspense>
  );
}

function InvoicePageRoute() {
  const session = useSession();
  const params = useParams<{ id: string }>();
  if (!session) return null;
  return <InvoiceView session={session} invoiceId={Number(params.id)} />;
}

function InvoiceView({ session, invoiceId }: { session: Session; invoiceId: number }) {
  const canWriteInvoice = session.permissions.includes("INVOICE_WRITE");
  const canReadPayments = session.permissions.includes("PAYMENT_READ");
  const canPay = session.permissions.includes("PAYMENT_WRITE");

  const [invoice, setInvoice] = useState<Invoice | null>(null);
  const [statement, setStatement] = useState<InvoiceStatement | null>(null);
  const [methods, setMethods] = useState<PaymentMethod[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);

  const [amount, setAmount] = useState("");
  const [methodId, setMethodId] = useState("");
  const [reference, setReference] = useState("");
  const [payError, setPayError] = useState<unknown>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const [loadedInvoice, loadedStatement] = await Promise.all([
          api<Invoice>(`/api/invoices/${invoiceId}`),
          canReadPayments
            ? api<InvoiceStatement>(`/api/invoices/${invoiceId}/payments`)
            : Promise.resolve(null),
        ]);
        if (!cancelled) {
          setInvoice(loadedInvoice);
          setStatement(loadedStatement);
          setError(null);
        }
      } catch (e) {
        if (!cancelled) setError(e);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [invoiceId, canReadPayments, reloadKey]);

  useEffect(() => {
    if (!canPay) return;
    let cancelled = false;
    api<PaymentMethod[]>("/api/payment-methods")
      .then((list) => {
        if (!cancelled) setMethods(list);
      })
      .catch(() => {
        // the payment form simply shows no methods; the invoice itself still works
      });
    return () => {
      cancelled = true;
    };
  }, [canPay]);

  const methodName = methods.find((m) => String(m.paymentMethodId) === methodId)?.methodName;
  const needsReference = methodName !== undefined && methodName !== "CASH";
  const balance = statement?.balance ?? 0;
  const payable = invoice?.status === "UNPAID" || invoice?.status === "PARTIALLY_PAID";

  async function pay(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    setPayError(null);
    try {
      await api(`/api/invoices/${invoiceId}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(amount),
          paymentMethodId: Number(methodId),
          transactionReference: needsReference ? reference.trim() : null,
        }),
      });
      toast.success("Payment recorded");
      setAmount("");
      setReference("");
      setReloadKey((key) => key + 1);
    } catch (e) {
      setPayError(e);
    } finally {
      setBusy(false);
    }
  }

  async function cancelInvoice() {
    if (!window.confirm("Cancel this invoice? This cannot be undone.")) return;
    try {
      await api(`/api/invoices/${invoiceId}/cancel`, { method: "PATCH" });
      toast.success("Invoice cancelled");
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    }
  }

  const amountNumber = Number(amount);
  const amountValid = amount !== "" && amountNumber > 0 && amountNumber <= balance + 1e-9;
  const canSubmit = amountValid && methodId !== "" && (!needsReference || reference.trim() !== "");

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Invoice #{invoiceId}</h1>
        <div className="flex gap-2 print:hidden">
          {invoice && (
            <Button variant="outline" onClick={() => window.print()}>
              Print
            </Button>
          )}
          {canWriteInvoice && invoice?.status === "UNPAID" && (
            <Button variant="outline" onClick={cancelInvoice}>
              Cancel invoice
            </Button>
          )}
          <Link href="/invoices" className={buttonVariants({ variant: "outline" })}>
            All invoices
          </Link>
        </div>
      </div>

      <ErrorAlert error={error} />
      {!invoice && !error && <p className="text-sm text-muted-foreground">Loading...</p>}

      {invoice && (
        <>
          <Card className="bg-background">
            <CardContent className="flex flex-wrap items-center justify-between gap-2 pt-6">
              <div>
                <div className="font-medium">
                  {invoice.patientName ?? `Patient #${invoice.patientId}`}
                </div>
                {invoice.patientMrn && (
                  <div className="font-mono text-xs text-muted-foreground">
                    {invoice.patientMrn}
                  </div>
                )}
              </div>
              <div className="flex items-center gap-3 text-sm text-muted-foreground">
                <span>{dateTime(invoice.invoiceDate)}</span>
                <StatusBadge status={invoice.status} />
              </div>
            </CardContent>
          </Card>

          <Card className="overflow-x-auto bg-background">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead className="text-right">Qty</TableHead>
                  <TableHead className="text-right">Unit price</TableHead>
                  <TableHead className="text-right">Subtotal</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {invoice.items.map((item) => (
                  <TableRow key={item.invoiceItemId}>
                    <TableCell>{item.description}</TableCell>
                    <TableCell className="text-right">{item.quantity}</TableCell>
                    <TableCell className="text-right">{money(item.unitPrice)}</TableCell>
                    <TableCell className="text-right">{money(item.subtotal)}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <dl className="ml-auto w-full max-w-xs space-y-1 p-4 text-sm">
              <Row label="Total" value={money(invoice.totalAmount)} />
              <Row label="Discount" value={`- ${money(invoice.discountAmount)}`} />
              <Row label="Tax" value={money(invoice.taxAmount)} />
              <Row label="Net amount" value={money(invoice.netAmount)} bold />
              {statement && (
                <>
                  <Row label="Paid" value={money(statement.amountPaid)} />
                  <Row label="Balance" value={money(statement.balance)} bold />
                </>
              )}
            </dl>
          </Card>

          {statement && (
            <Card className="overflow-x-auto bg-background">
              <CardHeader>
                <CardTitle>Payments</CardTitle>
              </CardHeader>
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Method</TableHead>
                    <TableHead>Reference</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {statement.payments.map((payment) => (
                    <TableRow key={payment.paymentId}>
                      <TableCell>{dateTime(payment.paymentDate)}</TableCell>
                      <TableCell>{payment.paymentMethod}</TableCell>
                      <TableCell className="font-mono text-xs">
                        {payment.transactionReference ?? "-"}
                      </TableCell>
                      <TableCell className="text-right">{money(payment.amountPaid)}</TableCell>
                    </TableRow>
                  ))}
                  {statement.payments.length === 0 && (
                    <TableRow>
                      <TableCell colSpan={4} className="text-muted-foreground">
                        No payments yet
                      </TableCell>
                    </TableRow>
                  )}
                </TableBody>
              </Table>
            </Card>
          )}

          {canPay && statement && payable && (
            <Card className="bg-background print:hidden">
              <CardHeader>
                <CardTitle>Record payment</CardTitle>
              </CardHeader>
              <CardContent>
                <form onSubmit={pay} className="space-y-4">
                  <ErrorAlert error={payError} />
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="amount">Amount (KES)</Label>
                      <div className="flex gap-2">
                        <Input
                          id="amount"
                          type="number"
                          min="0.01"
                          step="0.01"
                          value={amount}
                          onChange={(e) => setAmount(e.target.value)}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => setAmount(balance.toFixed(2))}
                        >
                          Full balance
                        </Button>
                      </div>
                      {amount !== "" && !amountValid && (
                        <p className="text-sm text-destructive">
                          Enter an amount between 0.01 and {money(balance)}
                        </p>
                      )}
                    </div>

                    <div className="space-y-1.5">
                      <Label htmlFor="method">Payment method</Label>
                      <Select value={methodId} onValueChange={setMethodId}>
                        <SelectTrigger id="method" className="w-full">
                          <SelectValue placeholder="Choose a method" />
                        </SelectTrigger>
                        <SelectContent>
                          {methods.map((m) => (
                            <SelectItem key={m.paymentMethodId} value={String(m.paymentMethodId)}>
                              {m.methodName.replace("_", " ")}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  {needsReference && (
                    <div className="space-y-1.5">
                      <Label htmlFor="reference">Transaction reference</Label>
                      <Input
                        id="reference"
                        placeholder="For example the M-Pesa code"
                        value={reference}
                        onChange={(e) => setReference(e.target.value)}
                      />
                    </div>
                  )}

                  <Button type="submit" disabled={busy || !canSubmit}>
                    {busy ? "Saving..." : "Record payment"}
                  </Button>
                </form>
              </CardContent>
            </Card>
          )}
        </>
      )}
    </AppShell>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <div className={`flex justify-between ${bold ? "font-semibold" : ""}`}>
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{value}</dd>
    </div>
  );
}
