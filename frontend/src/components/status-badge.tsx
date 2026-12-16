import { cn } from "@/lib/utils";

const styles: Record<string, string> = {
  // appointments
  BOOKED: "bg-sky-50 text-sky-700 ring-sky-600/20",
  CHECKED_IN: "bg-amber-50 text-amber-800 ring-amber-600/25",
  COMPLETED: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  CANCELLED: "bg-slate-100 text-slate-600 ring-slate-500/20",
  NO_SHOW: "bg-rose-50 text-rose-700 ring-rose-600/20",
RESCHEDULE_REQUIRED: "bg-orange-50 text-orange-800 ring-orange-600/30",
  // invoices
  UNPAID: "bg-rose-50 text-rose-700 ring-rose-600/20",
  PARTIALLY_PAID: "bg-amber-50 text-amber-800 ring-amber-600/25",
  PAID: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  // doctor schedules
  AVAILABLE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  UNAVAILABLE: "bg-slate-100 text-slate-600 ring-slate-500/20",
  ON_LEAVE: "bg-amber-50 text-amber-800 ring-amber-600/25",
  // staff
  ACTIVE: "bg-emerald-50 text-emerald-700 ring-emerald-600/20",
  INACTIVE: "bg-slate-100 text-slate-600 ring-slate-500/20",
  SUSPENDED: "bg-amber-50 text-amber-800 ring-amber-600/25",
  TERMINATED: "bg-rose-50 text-rose-700 ring-rose-600/20",
};

const labels: Record<string, string> = {
  CHECKED_IN: "Checked in",
  NO_SHOW: "No-show",
  RESCHEDULE_REQUIRED: "Needs reschedule",
  PARTIALLY_PAID: "Partly paid",
};

export function statusLabel(status: string): string {
  return labels[status] ?? status.charAt(0) + status.slice(1).toLowerCase().replace(/_/g, " ");
}

export function StatusBadge({ status }: { status: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-medium ring-1 ring-inset",
        styles[status] ?? "bg-slate-100 text-slate-700 ring-slate-500/20",
      )}
    >
      <span aria-hidden className="size-1.5 rounded-full bg-current opacity-70" />
      {statusLabel(status)}
    </span>
  );
}
