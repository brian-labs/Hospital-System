"use client";

import { useEffect, useState } from "react";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { ServiceDialog } from "@/components/service-dialog";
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
import { api } from "@/lib/api";
import { money } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { CatalogService } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function ServicesPage() {
  const session = useSession();
  if (!session) return null;
  return <ServicesView session={session} />;
}

function ServicesView({ session }: { session: Session }) {
  const canWrite = session.permissions.includes("SERVICE_WRITE");

  const [services, setServices] = useState<CatalogService[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [query, setQuery] = useState("");
  // null = dialog closed, "new" = adding, a service = editing it
  const [dialog, setDialog] = useState<CatalogService | "new" | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<CatalogService[]>("/api/services")
      .then((list) => {
        if (!cancelled) {
          setServices(list);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [reloadKey]);

  const needle = query.trim().toLowerCase();
  const shown = (services ?? [])
    .filter(
      (s) => s.serviceName.toLowerCase().includes(needle) || s.category.toLowerCase().includes(needle),
    )
    .sort(
      (a, b) => a.category.localeCompare(b.category) || a.serviceName.localeCompare(b.serviceName),
    );
  const categories = [...new Set((services ?? []).map((s) => s.category))].sort();

  return (
    <AppShell session={session}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Service catalog</h1>
        {canWrite && <Button onClick={() => setDialog("new")}>Add service</Button>}
      </div>

      <Input
        placeholder="Search by service or category"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        className="max-w-sm"
      />

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Service</TableHead>
              <TableHead>Category</TableHead>
              <TableHead className="text-right">Unit price</TableHead>
              {canWrite && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {shown.map((service) => (
              <TableRow key={service.serviceId}>
                <TableCell className="font-medium">{service.serviceName}</TableCell>
                <TableCell>{service.category}</TableCell>
                <TableCell className="text-right">{money(service.unitPrice)}</TableCell>
                {canWrite && (
                  <TableCell className="text-right">
                    <Button variant="outline" size="sm" onClick={() => setDialog(service)}>
                      Edit
                    </Button>
                  </TableCell>
                )}
              </TableRow>
            ))}
            {services && shown.length === 0 && (
              <TableRow>
                <TableCell colSpan={canWrite ? 4 : 3} className="text-muted-foreground">
                  {needle
                    ? `No services match "${query.trim()}"`
                    : canWrite
                      ? "No services yet. Use Add service to create one."
                      : "No services found"}
                </TableCell>
              </TableRow>
            )}
            {!services && !error && (
              <TableRow>
                <TableCell colSpan={canWrite ? 4 : 3} className="text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {canWrite && (
        <ServiceDialog
          // a new key per target gives each service its own clean form
          key={dialog === null ? "closed" : dialog === "new" ? "new" : dialog.serviceId}
          open={dialog !== null}
          onOpenChange={(open) => {
            if (!open) setDialog(null);
          }}
          service={dialog === "new" ? null : dialog}
          categories={categories}
          onSaved={() => setReloadKey((key) => key + 1)}
        />
      )}
    </AppShell>
  );
}
