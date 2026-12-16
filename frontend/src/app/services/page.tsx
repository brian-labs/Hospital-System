"use client";

import { useEffect, useMemo, useState } from "react";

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

  const categories = useMemo(
    () =>
      [...new Set((services ?? []).map((service) => service.category))].sort(
        (a, b) => a.localeCompare(b),
      ),
    [services],
  );

  const needle = query.trim().toLowerCase();

  const shown = useMemo(
    () =>
      (services ?? [])
        .filter(
          (service) =>
            service.serviceName.toLowerCase().includes(needle) ||
            service.category.toLowerCase().includes(needle),
        )
        .sort(
          (a, b) =>
            a.category.localeCompare(b.category) ||
            a.serviceName.localeCompare(b.serviceName),
        ),
    [services, needle],
  );

  return (
    <AppShell session={session}>
      <div className="space-y-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">
              Service catalog
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Browse hospital services, categories, and standard unit prices.
            </p>
          </div>

          {canWrite && (
            <Button onClick={() => setDialog("new")}>
              Add service
            </Button>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Card className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Total services
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {services?.length ?? "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Services registered in the catalog
            </p>
          </Card>

          <Card className="p-5">
            <p className="text-sm font-medium text-muted-foreground">
              Categories
            </p>
            <p className="mt-2 text-3xl font-semibold tabular-nums">
              {services ? categories.length : "—"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              Distinct service categories
            </p>
          </Card>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold">Available services</h2>
            <p className="text-sm text-muted-foreground">
              {services
                ? `${shown.length} of ${services.length} services`
                : "Loading service catalog"}
            </p>
          </div>

          <Input
            placeholder="Search by service or category..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full sm:max-w-sm"
          />
        </div>

        <ErrorAlert error={error} />

        <Card className="overflow-hidden bg-background">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Service</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead className="text-right">Unit price</TableHead>
                  {canWrite && (
                    <TableHead className="w-[100px] text-right">
                      Actions
                    </TableHead>
                  )}
                </TableRow>
              </TableHeader>

              <TableBody>
                {shown.map((service) => (
                  <TableRow key={service.serviceId}>
                    <TableCell>
                      <span className="font-medium">
                        {service.serviceName}
                      </span>
                    </TableCell>

                    <TableCell>
                      <span className="inline-flex rounded-full border px-2.5 py-1 text-xs font-medium text-muted-foreground">
                        {service.category}
                      </span>
                    </TableCell>

                    <TableCell className="text-right font-medium tabular-nums">
                      {money(service.unitPrice)}
                    </TableCell>

                    {canWrite && (
                      <TableCell className="text-right">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setDialog(service)}
                        >
                          Edit
                        </Button>
                      </TableCell>
                    )}
                  </TableRow>
                ))}

                {services && shown.length === 0 && (
                  <TableRow>
                    <TableCell
                      colSpan={canWrite ? 4 : 3}
                      className="h-32 text-center"
                    >
                      <p className="font-medium">
                        {needle
                          ? "No matching services"
                          : "No services available"}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">
                        {needle
                          ? "Try another service name or category."
                          : canWrite
                            ? "Use Add service to create the first catalog entry."
                            : "There are currently no services in the catalog."}
                      </p>
                    </TableCell>
                  </TableRow>
                )}

                {!services && !error && (
                  <TableRow>
                    <TableCell
                      colSpan={canWrite ? 4 : 3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Loading services...
                    </TableCell>
                  </TableRow>
                )}

                 {!services && Boolean(error) && (
                  <TableRow>
                    <TableCell
                      colSpan={canWrite ? 4 : 3}
                      className="h-24 text-center text-muted-foreground"
                    >
                      Unable to load services.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        </Card>

        {canWrite && (
          <ServiceDialog
            key={
              dialog === null
                ? "closed"
                : dialog === "new"
                  ? "new"
                  : dialog.serviceId
            }
            open={dialog !== null}
            onOpenChange={(open) => {
              if (!open) setDialog(null);
            }}
            service={dialog === "new" ? null : dialog}
            categories={categories}
            onSaved={() => setReloadKey((key) => key + 1)}
          />
        )}
      </div>
    </AppShell>
  );
}
