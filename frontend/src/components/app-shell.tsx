"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { clearSession, type Session } from "@/lib/session";

export function AppShell({ session, children }: { session: Session; children: ReactNode }) {
  const router = useRouter();

  function logout() {
    clearSession();
    router.replace("/login");
  }

  return (
    <div className="min-h-screen bg-muted/30">
      <header className="flex items-center justify-between border-b bg-background px-4 py-3">
        <Link href="/patients" className="font-semibold">
          Hospital System
        </Link>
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
