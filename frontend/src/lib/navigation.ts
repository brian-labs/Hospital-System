import {
  CalendarClock,
  CalendarDays,
  Building2,
  LayoutDashboard,
  ReceiptText,
  ShieldCheck,
  Stethoscope,
  Tags,
  UserCog,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = {
  label: string;
  href: string;
  icon: LucideIcon;
  /** Shown only when the user has this permission. Omit for everyone. */
  permission?: string;
  /** Not built yet: shown, but disabled with a "Soon" tag. */
  soon?: boolean;
};

export type NavGroup = { label: string; items: NavItem[] };

export const navigation: NavGroup[] = [
  {
    label: "Overview",
    items: [{ label: "Dashboard", href: "/dashboard", icon: LayoutDashboard }],
  },
  {
    label: "Front desk",
    items: [
      { label: "Patients", href: "/patients", icon: Users, permission: "PATIENT_READ" },
      {
        label: "Appointments",
        href: "/appointments",
        icon: CalendarDays,
        permission: "APPOINTMENT_READ",
      },
    ],
  },
  {
    label: "Clinical",
    items: [
      {
        label: "Doctors",
        href: "/doctors",
        icon: Stethoscope,
        permission: "DOCTOR_READ",
        soon: true,
      },
      {
        label: "Schedules",
        href: "/schedules",
        icon: CalendarClock,
        permission: "SCHEDULE_READ",
        soon: true,
      },
    ],
  },
  {
    label: "Billing",
    items: [
      {
        label: "Invoices",
        href: "/invoices",
        icon: ReceiptText,
        permission: "INVOICE_READ",
        soon: true,
      },
      {
        label: "Service catalog",
        href: "/services",
        icon: Tags,
        permission: "SERVICE_READ",
        soon: true,
      },
    ],
  },
  {
    label: "Administration",
    items: [
      { label: "Staff", href: "/staff", icon: UserCog, permission: "STAFF_READ", soon: true },
      {
        label: "Departments",
        href: "/departments",
        icon: Building2,
        permission: "DEPARTMENT_READ",
        soon: true,
      },
      {
        label: "Users & roles",
        href: "/users",
        icon: ShieldCheck,
        permission: "USER_READ",
        soon: true,
      },
    ],
  },
];

export function can(permissions: string[], permission?: string): boolean {
  return !permission || permissions.includes(permission);
}

/** Navigation filtered to what this user may see; empty groups are dropped. */
export function visibleNavigation(permissions: string[]): NavGroup[] {
  return navigation
    .map((group) => ({
      ...group,
      items: group.items.filter((item) => can(permissions, item.permission)),
    }))
    .filter((group) => group.items.length > 0);
}

/**
 * The login response has permissions but not the role name, so this is a best guess
 * for display only. It never decides access.
 */
export function roleLabel(permissions: string[]): string {
  const has = (p: string) => permissions.includes(p);
  if (has("USER_WRITE") || has("ROLE_WRITE") || has("DOCTOR_WRITE")) return "Administrator";
  if (has("VISITNOTE_WRITE")) return "Doctor";
  if (has("SERVICE_WRITE")) return "Accountant";
  if (has("PATIENT_WRITE") && has("INVOICE_WRITE")) return "Receptionist";
  if (has("PATIENT_WRITE") && has("VISITNOTE_READ")) return "Nurse";
  return "Staff";
}

export function initials(name: string): string {
  const parts = name.replace(/[._-]+/g, " ").trim().split(/\s+/);
  const letters = parts.length > 1 ? parts[0][0] + parts[parts.length - 1][0] : name.slice(0, 2);
  return letters.toUpperCase();
}
