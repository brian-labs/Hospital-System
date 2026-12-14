"use client";

import { ChevronDown, LogOut, Menu, Search, Stethoscope, X } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent, type ReactNode } from "react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { can, initials, roleLabel, visibleNavigation } from "@/lib/navigation";
import { clearSession, type Session } from "@/lib/session";
import { cn } from "@/lib/utils";

function Brand() {
  return (
    <Link href="/dashboard" className="flex items-center gap-2.5 px-2">
      <span className="grid size-9 place-items-center rounded-xl bg-teal-700 text-white shadow-sm">
        <Stethoscope className="size-5" aria-hidden />
      </span>
      <span className="text-[1.0625rem] font-semibold tracking-tight text-slate-900">
        Hospital System
      </span>
    </Link>
  );
}

function SidebarNav({ session, onNavigate }: { session: Session; onNavigate?: () => void }) {
  const pathname = usePathname();
  const groups = visibleNavigation(session.permissions);

  return (
    <nav aria-label="Main" className="flex-1 space-y-6 overflow-y-auto px-3 py-2">
      {groups.map((group) => (
        <div key={group.label}>
          <p className="mb-1.5 px-3 text-xs font-semibold uppercase tracking-wider text-slate-500">
            {group.label}
          </p>
          <ul className="space-y-0.5">
            {group.items.map(({ label, href, icon: Icon, soon }) => {
              const active = pathname === href || pathname.startsWith(`${href}/`);
              const base =
                "flex items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] font-medium transition-colors";
              if (soon) {
                return (
                  <li key={href}>
                    <span
                      aria-disabled
                      title="Coming soon"
                      className={cn(base, "cursor-not-allowed text-slate-400")}
                    >
                      <Icon className="size-[1.125rem]" aria-hidden />
                      {label}
                      <span className="ml-auto rounded-full bg-slate-100 px-2 py-0.5 text-[0.6875rem] font-semibold text-slate-500">
                        Soon
                      </span>
                    </span>
                  </li>
                );
              }
              return (
                <li key={href}>
                  <Link
                    href={href}
                    onClick={onNavigate}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      base,
                      active
                        ? "bg-teal-50 text-teal-800"
                        : "text-slate-700 hover:bg-slate-100 hover:text-slate-900",
                    )}
                  >
                    <Icon
                      className={cn("size-[1.125rem]", active ? "text-teal-700" : "text-slate-500")}
                      aria-hidden
                    />
                    {label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}

function UserCard({ session }: { session: Session }) {
  return (
    <div className="flex items-center gap-3">
      <span className="grid size-9 shrink-0 place-items-center rounded-full bg-teal-100 text-sm font-semibold text-teal-800">
        {initials(session.userName)}
      </span>
      <span className="hidden min-w-0 text-left leading-tight sm:block">
        <span className="block truncate text-sm font-semibold text-slate-900">
          {session.userName}
        </span>
        <span className="block truncate text-xs text-slate-500">
          {roleLabel(session.permissions)}
        </span>
      </span>
    </div>
  );
}

export function AppShell({ session, children }: { session: Session; children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [search, setSearch] = useState("");
  const canSearch = can(session.permissions, "PATIENT_READ");

  // close the mobile drawer on Escape
  useEffect(() => {
    if (!drawerOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setDrawerOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawerOpen]);

  function logout() {
    clearSession();
    router.replace("/login");
  }

  function submitSearch(event: FormEvent) {
    event.preventDefault();
    const q = search.trim();
    router.push(q ? `/patients?q=${encodeURIComponent(q)}` : "/patients");
  }

  const sidebarFooter = (
    <div className="border-t border-slate-200 p-3">
      <button
        type="button"
        onClick={logout}
        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-[0.9375rem] font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900"
      >
        <LogOut className="size-[1.125rem]" aria-hidden />
        Sign out
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200 bg-white lg:flex print:hidden">
        <div className="flex h-16 items-center px-3">
          <Brand />
        </div>
        <SidebarNav session={session} />
        {sidebarFooter}
      </aside>

      {/* Mobile drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal aria-label="Menu">
          <div
            className="absolute inset-0 bg-slate-900/40 backdrop-blur-[2px] animate-in fade-in"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="absolute inset-y-0 left-0 flex w-72 max-w-[85vw] flex-col bg-white shadow-xl animate-in slide-in-from-left duration-200">
            <div className="flex h-16 items-center justify-between px-3">
              <Brand />
              <button
                type="button"
                onClick={() => setDrawerOpen(false)}
                aria-label="Close menu"
                className="grid size-9 place-items-center rounded-lg text-slate-500 hover:bg-slate-100"
              >
                <X className="size-5" />
              </button>
            </div>
            <SidebarNav session={session} onNavigate={() => setDrawerOpen(false)} />
            {sidebarFooter}
          </aside>
        </div>
      )}

      <div className="lg:pl-64 print:pl-0">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-16 items-center gap-3 border-b border-slate-200 bg-white/85 px-4 backdrop-blur sm:px-6 print:hidden">
          <button
            type="button"
            onClick={() => setDrawerOpen(true)}
            aria-label="Open menu"
            className="grid size-10 place-items-center rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden"
          >
            <Menu className="size-5" />
          </button>

          {canSearch ? (
            <form onSubmit={submitSearch} role="search" className="relative w-full max-w-md">
              <Search
                aria-hidden
                className="pointer-events-none absolute left-3 top-1/2 size-[1.125rem] -translate-y-1/2 text-slate-400"
              />
              <input
                key={pathname}
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search patients…"
                aria-label="Search patients"
                className="h-10 w-full rounded-lg border border-slate-200 bg-slate-50 pl-10 pr-3 text-[0.9375rem] text-slate-900 outline-none transition placeholder:text-slate-400 focus:border-teal-600 focus:bg-white focus:ring-3 focus:ring-teal-600/15"
              />
            </form>
          ) : (
            <div className="flex-1" />
          )}

          <div className="ml-auto">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className="flex items-center gap-2 rounded-lg py-1 pl-1 pr-2 outline-none transition-colors hover:bg-slate-100 focus-visible:ring-3 focus-visible:ring-teal-600/20"
                >
                  <UserCard session={session} />
                  <ChevronDown className="hidden size-4 text-slate-400 sm:block" aria-hidden />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel className="font-normal">
                  <span className="block text-sm font-semibold">{session.userName}</span>
                  <span className="block text-xs text-muted-foreground">
                    {roleLabel(session.permissions)}
                  </span>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onSelect={logout}>
                  <LogOut className="size-4" aria-hidden />
                  Sign out
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>

        <main className="mx-auto max-w-7xl space-y-6 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
