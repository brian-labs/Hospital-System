"use client";

import { useEffect, useState, type FormEvent } from "react";
import { toast } from "sonner";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { errorMessage } from "@/lib/errors";
import type { CreateRoleRequest, Permission, Role } from "@/lib/types";

/**
 * Roles and what each one allows. Adding a role and changing its permissions needs
 * `canWrite` (ROLE_WRITE); the permission list itself needs PERMISSION_READ.
 */
export function RolesPanel({
  canWrite,
  canReadPermissions,
}: {
  canWrite: boolean;
  canReadPermissions: boolean;
}) {
  const [roles, setRoles] = useState<Role[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [permissions, setPermissions] = useState<Permission[]>([]);
  const [editingId, setEditingId] = useState<number | null>(null);
  // permission ids being added or removed right now, so a double click cannot send two requests
  const [pending, setPending] = useState<Set<string>>(new Set());

  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [creating, setCreating] = useState(false);
  const [createError, setCreateError] = useState<unknown>(null);

  useEffect(() => {
    let cancelled = false;
    api<Role[]>("/api/roles")
      .then((list) => {
        if (!cancelled) setRoles(list);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!canReadPermissions) return;
    let cancelled = false;
    api<Permission[]>("/api/permissions")
      .then((list) => {
        if (!cancelled) setPermissions(list);
      })
      .catch(() => {
        // without the list, roles are still shown, just not editable
      });
    return () => {
      cancelled = true;
    };
  }, [canReadPermissions]);

  const canEditPermissions = canWrite && permissions.length > 0;

  function replaceRole(updated: Role) {
    setRoles((current) => (current ?? []).map((r) => (r.roleId === updated.roleId ? updated : r)));
  }

  async function toggle(role: Role, permission: Permission) {
    const key = `${role.roleId}:${permission.permissionId}`;
    if (pending.has(key)) return;
    const has = role.permissions.includes(permission.permissionCode);
    setPending((current) => new Set(current).add(key));
    try {
      const updated = await api<Role>(
        `/api/roles/${role.roleId}/permissions/${permission.permissionId}`,
        { method: has ? "DELETE" : "POST" },
      );
      replaceRole(updated);
    } catch (e) {
      toast.error(errorMessage(e));
    } finally {
      setPending((current) => {
        const next = new Set(current);
        next.delete(key);
        return next;
      });
    }
  }

  async function createRole(event: FormEvent) {
    event.preventDefault();
    if (creating || name.trim() === "") return;
    setCreating(true);
    setCreateError(null);
    try {
      const body: CreateRoleRequest = {
        roleName: name.trim(),
        roleDescription: description.trim(),
      };
      const created = await api<Role>("/api/roles", {
        method: "POST",
        body: JSON.stringify(body),
      });
      setRoles((current) => [...(current ?? []), created]);
      setName("");
      setDescription("");
      setEditingId(created.roleId);
      toast.success(`Role ${created.roleName} created`);
    } catch (e) {
      setCreateError(e);
    } finally {
      setCreating(false);
    }
  }

  const sortedPermissions = [...permissions].sort((a, b) =>
    a.permissionCode.localeCompare(b.permissionCode),
  );

  return (
    <div className="space-y-4">
      <ErrorAlert error={error} />
      {!roles && !error && <p className="text-sm text-muted-foreground">Loading...</p>}
      {roles && roles.length === 0 && <p className="text-sm text-muted-foreground">No roles yet.</p>}

      {roles?.map((role) => {
        const editing = editingId === role.roleId;
        return (
          <Card key={role.roleId} className="bg-background">
            <CardHeader className="flex flex-row items-start justify-between gap-3">
              <div className="space-y-1">
                <CardTitle className="text-lg">{role.roleName}</CardTitle>
                {role.roleDescription && (
                  <p className="text-sm text-muted-foreground">{role.roleDescription}</p>
                )}
              </div>
              {canEditPermissions && (
                <Button
                  variant="outline"
                  size="sm"
                  aria-expanded={editing}
                  onClick={() => setEditingId(editing ? null : role.roleId)}
                >
                  {editing ? "Done" : "Edit permissions"}
                </Button>
              )}
            </CardHeader>
            <CardContent>
              {!editing ? (
                role.permissions.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No permissions.</p>
                ) : (
                  <ul className="flex flex-wrap gap-1.5" aria-label={`${role.roleName} permissions`}>
                    {[...role.permissions].sort().map((code) => (
                      <li
                        key={code}
                        className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs text-muted-foreground"
                      >
                        {code}
                      </li>
                    ))}
                  </ul>
                )
              ) : (
                <fieldset className="grid gap-x-4 gap-y-1 sm:grid-cols-2 lg:grid-cols-3">
                  <legend className="sr-only">Permissions of {role.roleName}</legend>
                  {sortedPermissions.map((permission) => {
                    const key = `${role.roleId}:${permission.permissionId}`;
                    return (
                      <label
                        key={permission.permissionId}
                        title={permission.permissionDescription ?? undefined}
                        className="flex items-center gap-2 py-1 font-mono text-xs"
                      >
                        <input
                          type="checkbox"
                          checked={role.permissions.includes(permission.permissionCode)}
                          disabled={pending.has(key)}
                          onChange={() => toggle(role, permission)}
                        />
                        {permission.permissionCode}
                      </label>
                    );
                  })}
                </fieldset>
              )}
            </CardContent>
          </Card>
        );
      })}

      {canWrite && (
        <form onSubmit={createRole} className="space-y-4 rounded-lg border bg-background p-4">
          <h3 className="font-medium">Add role</h3>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="role-name">Role name</Label>
              <Input
                id="role-name"
                maxLength={50}
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="role-description">Description</Label>
              <Input
                id="role-description"
                maxLength={255}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </div>
          </div>
          <ErrorAlert error={createError} />
          <Button type="submit" disabled={creating || name.trim() === ""}>
            {creating ? "Adding..." : "Add role"}
          </Button>
        </form>
      )}
    </div>
  );
}
