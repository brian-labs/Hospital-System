"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";

import { AppShell } from "@/components/app-shell";
import { CreateUserDialog } from "@/components/create-user-dialog";
import { ErrorAlert } from "@/components/error-alert";
import { RolesPanel } from "@/components/roles-panel";
import { StatusBadge } from "@/components/status-badge";
import { Button } from "@/components/ui/button";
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
import { errorMessage } from "@/lib/errors";
import { dateTime } from "@/lib/format";
import type { Session } from "@/lib/session";
import type { PageResponse, UserAccount } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function UsersPage() {
  const session = useSession();

  if (!session) return null;

  return <UsersView session={session} />;
}

type Tab = "users" | "roles";

function UsersView({ session }: { session: Session }) {
  const canWriteUsers = session.permissions.includes("USER_WRITE");
  const canReadRoles = session.permissions.includes("ROLE_READ");

  const [tab, setTab] = useState<Tab>("users");

  return (
    <AppShell session={session}>
      <div className="mx-auto max-w-[1500px] space-y-6">
        {/* Header */}
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <span>Administration</span>
              <span>/</span>
              <span className="text-foreground">Users &amp; roles</span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              Users &amp; roles
            </h1>

            <p className="max-w-2xl text-sm text-muted-foreground">
              Manage system accounts, monitor account status and control
              access through roles and permissions.
            </p>
          </div>
        </div>

        {/* Navigation */}
        {canReadRoles && (
          <div className="flex flex-wrap items-center gap-2 border-b pb-3">
            <Button
              variant={tab === "users" ? "default" : "ghost"}
              size="sm"
              aria-pressed={tab === "users"}
              onClick={() => setTab("users")}
            >
              Users
            </Button>

            <Button
              variant={tab === "roles" ? "default" : "ghost"}
              size="sm"
              aria-pressed={tab === "roles"}
              onClick={() => setTab("roles")}
            >
              Roles &amp; permissions
            </Button>
          </div>
        )}

        {tab === "users" ? (
          <UsersList
            currentUserName={session.userName}
            canWrite={canWriteUsers}
          />
        ) : (
          <RolesPanel
            canWrite={session.permissions.includes("ROLE_WRITE")}
            canReadPermissions={session.permissions.includes(
              "PERMISSION_READ"
            )}
          />
        )}
      </div>
    </AppShell>
  );
}

function UsersList({
  currentUserName,
  canWrite,
}: {
  currentUserName: string;
  canWrite: boolean;
}) {
  const [page, setPage] = useState(0);
  const [data, setData] =
    useState<PageResponse<UserAccount> | null>(null);

  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    api<PageResponse<UserAccount>>(
      `/api/users?page=${page}&size=20`
    )
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  async function deactivate(user: UserAccount) {
    if (
      !window.confirm(
        `Deactivate ${user.userName}? They will not be able to log in again. This cannot be undone from here.`
      )
    ) {
      return;
    }

    setBusyId(user.userId);

    try {
      await api<void>(
        `/api/users/${user.userId}/deactivate`,
        { method: "PATCH" }
      );

      toast.success(`${user.userName} deactivated`);
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  const users = data?.content ?? [];
  const activeUsers = users.filter((user) => user.active).length;
  const inactiveUsers = users.filter((user) => !user.active).length;

  return (
    <div className="space-y-6">
      {/* Users heading and action */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-semibold tracking-tight">
            System users
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            View and manage accounts registered in the hospital system.
          </p>
        </div>

        {canWrite && (
          <Button onClick={() => setCreateOpen(true)}>
            <span className="mr-2">+</span>
            Add user
          </Button>
        )}
      </div>

      {/* Summary */}
      <div className="grid gap-4 sm:grid-cols-3">
        <Card className="p-5">
          <p className="text-sm font-medium text-muted-foreground">
            Total users
          </p>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {data ? data.totalElements : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Registered accounts
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-medium text-muted-foreground">
            Active on this page
          </p>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {data ? activeUsers : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Accounts currently active
          </p>
        </Card>

        <Card className="p-5">
          <p className="text-sm font-medium text-muted-foreground">
            Inactive on this page
          </p>
          <p className="mt-3 text-3xl font-bold tabular-nums">
            {data ? inactiveUsers : "—"}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Deactivated accounts
          </p>
        </Card>
      </div>

      <ErrorAlert error={error} />

      {/* User table */}
      <Card className="overflow-hidden bg-background">
        <div className="flex flex-col justify-between gap-2 border-b p-5 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-semibold">User directory</h3>
            <p className="mt-1 text-sm text-muted-foreground">
              Account details and access status.
            </p>
          </div>

          {data && (
            <p className="text-sm text-muted-foreground">
              {data.totalElements} registered users
            </p>
          )}
        </div>

        <div className="overflow-x-auto">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40 hover:bg-muted/40">
                <TableHead className="h-12 pl-5">User</TableHead>
                <TableHead>Email address</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                {canWrite && (
                  <TableHead className="pr-5 text-right">
                    Actions
                  </TableHead>
                )}
              </TableRow>
            </TableHeader>

            <TableBody>
              {data?.content.map((user) => (
                <TableRow
                  key={user.userId}
                  className="transition-colors hover:bg-muted/30"
                >
                  <TableCell className="min-w-[180px] pl-5">
                    <div className="flex items-center gap-3">
                      <div className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-sm font-semibold text-primary">
                        {user.userName.slice(0, 2).toUpperCase()}
                      </div>

                      <div className="min-w-0">
                        <p className="font-medium">
                          {user.userName}
                          {user.userName === currentUserName && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">
                              You
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          User #{user.userId}
                        </p>
                      </div>
                    </div>
                  </TableCell>

                  <TableCell className="min-w-[200px] text-sm">
                    {user.userEmail}
                  </TableCell>

                  <TableCell>
                    <StatusBadge
                      status={user.active ? "ACTIVE" : "INACTIVE"}
                    />
                  </TableCell>

                  <TableCell className="whitespace-nowrap text-sm text-muted-foreground">
                    {dateTime(user.createdAt)}
                  </TableCell>

                  {canWrite && (
                    <TableCell className="pr-5 text-right">
                      {user.active &&
                        user.userName !== currentUserName && (
                          <Button
                            variant="outline"
                            size="sm"
                            disabled={busyId === user.userId}
                            aria-label={`Deactivate ${user.userName}`}
                            onClick={() => deactivate(user)}
                          >
                            {busyId === user.userId
                              ? "Deactivating..."
                              : "Deactivate"}
                          </Button>
                        )}

                      {user.userName === currentUserName && (
                        <span className="text-xs text-muted-foreground">
                          Current account
                        </span>
                      )}

                      {!user.active && (
                        <span className="text-xs text-muted-foreground">
                          Inactive
                        </span>
                      )}
                    </TableCell>
                  )}
                </TableRow>
              ))}

              {data && data.content.length === 0 && (
                <TableRow>
                  <TableCell
                    colSpan={canWrite ? 5 : 4}
                    className="h-48 text-center"
                  >
                    <div className="space-y-2">
                      <p className="font-medium">No users found</p>
                      <p className="text-sm text-muted-foreground">
                        No user accounts are available on this page.
                      </p>
                    </div>
                  </TableCell>
                </TableRow>
              )}

              {!data && !error && (
                <TableRow>
                  <TableCell
                    colSpan={canWrite ? 5 : 4}
                    className="h-40 text-center text-sm text-muted-foreground"
                  >
                    Loading users...
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex flex-col gap-3 border-t p-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground">
              Page{" "}
              <span className="font-medium text-foreground">
                {data.page + 1}
              </span>{" "}
              of{" "}
              <span className="font-medium text-foreground">
                {data.totalPages}
              </span>
              {" · "}
              {data.totalElements} total users
            </p>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                disabled={page === 0}
                onClick={() => setPage((current) => current - 1)}
              >
                ← Previous
              </Button>

              <Button
                variant="outline"
                size="sm"
                disabled={page + 1 >= data.totalPages}
                onClick={() => setPage((current) => current + 1)}
              >
                Next →
              </Button>
            </div>
          </div>
        )}
      </Card>

      {/* Create user dialog */}
      {canWrite && (
        <CreateUserDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => {
            setReloadKey((key) => key + 1);
          }}
        />
      )}
    </div>
  );
}
