"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { clearSession, type Session } from "@/lib/session";

const NAV = [
  { href: "/patients", label: "Patients", permission: "PATIENT_READ" },
  { href: "/appointments", label: "Appointments", permission: "APPOINTMENT_READ" },
];

export function AppShell({ session, children }: { session: Session; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  function logout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="flex items-center justify-between gap-4 border-b bg-background px-4 py-3">
        <div className="flex items-center gap-6">
          <Link href="/patients" className="font-semibold">
            Hospital System
          </Link>
          <nav className="flex gap-4 text-sm">
            {NAV.filter((item) => session.permissions.includes(item.permission)).map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "text-muted-foreground hover:text-foreground",
                  pathname.startsWith(item.href) && "font-medium text-foreground",
                )}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="flex items-center gap-3 text-sm text-muted-foreground">
          <span>{session.userName}</span>
          <Button variant="outline" size="sm" onClick={logout}>
            Log out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-5xl space-y-4 p-4 sm:p-6">{children}</main>
    </div>
  );
}
