"use client";

import { useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type { CatalogService, CreateServiceRequest, UpdateServiceRequest } from "@/lib/types";

// the same limits as the backend: at most 8 digits before the point and 2 after
const PRICE_FORMAT = /^\d{1,8}(\.\d{1,2})?$/;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** null creates a new service; a service edits its category and price */
  service: CatalogService | null;
  /** categories already in use, offered as suggestions */
  categories: string[];
  onSaved: (saved: CatalogService) => void;
};

export function ServiceDialog({ open, onOpenChange, service, categories, onSaved }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{service ? "Edit service" : "Add service"}</DialogTitle>
          <DialogDescription>
            {service
              ? "The name cannot be changed. Invoices already issued keep the price they were billed at."
              : "A priced item that can be billed on an invoice."}
          </DialogDescription>
        </DialogHeader>
        {/* mounted only while the dialog is open, so every opening starts from a clean form */}
        <ServiceForm
          service={service}
          categories={categories}
          onSaved={(saved) => {
            onSaved(saved);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function ServiceForm({
  service,
  categories,
  onSaved,
}: {
  service: CatalogService | null;
  categories: string[];
  onSaved: (saved: CatalogService) => void;
}) {
  const [name, setName] = useState(service?.serviceName ?? "");
  const [category, setCategory] = useState(service?.category ?? "");
  const [price, setPrice] = useState(service ? String(service.unitPrice) : "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const priceValid = PRICE_FORMAT.test(price.trim());
  const canSubmit =
    (service !== null || name.trim() !== "") && category.trim() !== "" && priceValid && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      let saved: CatalogService;
      if (service) {
        const body: UpdateServiceRequest = {
          category: category.trim(),
          unitPrice: Number(price),
        };
        saved = await api<CatalogService>(`/api/services/${service.serviceId}`, {
          method: "PUT",
          body: JSON.stringify(body),
        });
        toast.success("Service updated");
      } else {
        const body: CreateServiceRequest = {
          serviceName: name.trim(),
          category: category.trim(),
          unitPrice: Number(price),
        };
        saved = await api<CatalogService>("/api/services", {
          method: "POST",
          body: JSON.stringify(body),
        });
        toast.success("Service added");
      }
      onSaved(saved);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="service-name">Service name</Label>
        <Input
          id="service-name"
          maxLength={100}
          placeholder="For example Chest X-ray"
          disabled={service !== null}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="service-category">Category</Label>
          <Input
            id="service-category"
            maxLength={50}
            list="service-categories"
            placeholder="For example Laboratory"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          />
          <datalist id="service-categories">
            {categories.map((c) => (
              <option key={c} value={c} />
            ))}
          </datalist>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="service-price">Unit price (KES)</Label>
          <Input
            id="service-price"
            type="number"
            min="0"
            step="0.01"
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          {price !== "" && !priceValid && (
            <p className="text-sm text-destructive">
              Use a positive amount with at most 2 decimal places.
            </p>
          )}
        </div>
      </div>

      <ErrorAlert error={error} />

      <Button type="submit" disabled={!canSubmit}>
        {busy ? "Saving..." : service ? "Save changes" : "Add service"}
      </Button>
    </form>
  );
}
