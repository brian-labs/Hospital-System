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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold">Users &amp; roles</h1>
      </div>

      {canReadRoles && (
        <div className="flex gap-2" role="group" aria-label="Section">
          <Button
            variant={tab === "users" ? "default" : "outline"}
            size="sm"
            aria-pressed={tab === "users"}
            onClick={() => setTab("users")}
          >
            Users
          </Button>
          <Button
            variant={tab === "roles" ? "default" : "outline"}
            size="sm"
            aria-pressed={tab === "roles"}
            onClick={() => setTab("roles")}
          >
            Roles
          </Button>
        </div>
      )}

      {tab === "users" ? (
        <UsersList currentUserName={session.userName} canWrite={canWriteUsers} />
      ) : (
        <RolesPanel
          canWrite={session.permissions.includes("ROLE_WRITE")}
          canReadPermissions={session.permissions.includes("PERMISSION_READ")}
        />
      )}
    </AppShell>
  );
}

function UsersList({ currentUserName, canWrite }: { currentUserName: string; canWrite: boolean }) {
  const [page, setPage] = useState(0);
  const [data, setData] = useState<PageResponse<UserAccount> | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [createOpen, setCreateOpen] = useState(false);
  const [busyId, setBusyId] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<PageResponse<UserAccount>>(`/api/users?page=${page}&size=20`)
      .then((result) => {
        if (!cancelled) {
          setData(result);
          setError(null);
        }
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, [page, reloadKey]);

  async function deactivate(user: UserAccount) {
    if (
      !window.confirm(
        `Deactivate ${user.userName}? They will not be able to log in again. This cannot be undone from here.`,
      )
    ) {
      return;
    }
    setBusyId(user.userId);
    try {
      await api<void>(`/api/users/${user.userId}/deactivate`, { method: "PATCH" });
      toast.success(`${user.userName} deactivated`);
      setReloadKey((key) => key + 1);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <>
      {canWrite && (
        <div>
          <Button onClick={() => setCreateOpen(true)}>Add user</Button>
        </div>
      )}

      <ErrorAlert error={error} />

      <Card className="overflow-x-auto bg-background">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>User name</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Status</TableHead>
              <TableHead>Created</TableHead>
              {canWrite && <TableHead />}
            </TableRow>
          </TableHeader>
          <TableBody>
            {data?.content.map((user) => (
              <TableRow key={user.userId}>
                <TableCell className="font-medium">
                  {user.userName}
                  {user.userName === currentUserName && (
                    <span className="ml-2 text-xs font-normal text-muted-foreground">(you)</span>
                  )}
                </TableCell>
                <TableCell>{user.userEmail}</TableCell>
                <TableCell>
                  <StatusBadge status={user.active ? "ACTIVE" : "INACTIVE"} />
                </TableCell>
                <TableCell>{dateTime(user.createdAt)}</TableCell>
                {canWrite && (
                  <TableCell className="text-right">
                    {user.active && user.userName !== currentUserName && (
                      <Button
                        variant="outline"
                        size="sm"
                        disabled={busyId === user.userId}
                        aria-label={`Deactivate ${user.userName}`}
                        onClick={() => deactivate(user)}
                      >
                        Deactivate
                      </Button>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
            {data && data.content.length === 0 && (
              <TableRow>
                <TableCell colSpan={canWrite ? 5 : 4} className="text-muted-foreground">
                  No users found
                </TableCell>
              </TableRow>
            )}
            {!data && !error && (
              <TableRow>
                <TableCell colSpan={canWrite ? 5 : 4} className="text-muted-foreground">
                  Loading...
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
      </Card>

      {data && data.totalPages > 1 && (
        <div className="flex items-center justify-end gap-3 text-sm text-muted-foreground">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 0}
            onClick={() => setPage(page - 1)}
          >
            Previous
          </Button>
          <span>
            Page {data.page + 1} of {data.totalPages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page + 1 >= data.totalPages}
            onClick={() => setPage(page + 1)}
          >
            Next
          </Button>
        </div>
      )}

      {canWrite && (
        <CreateUserDialog
          open={createOpen}
          onOpenChange={setCreateOpen}
          onCreated={() => {
            // a new account sorts wherever the API puts it, so reload the current page
            setReloadKey((key) => key + 1);
          }}
        />
      )}
    </>
  );
}
