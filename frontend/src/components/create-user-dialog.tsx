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
import type { CreateUserRequest, UserAccount } from "@/lib/types";

// the same shape check the browser uses for type="email"; the backend has the final say
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (user: UserAccount) => void;
};

export function CreateUserDialog({ open, onOpenChange, onCreated }: Props) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Add user</DialogTitle>
          <DialogDescription>
            A login account. Link it to a staff member and give that person a role so it can do
            anything.
          </DialogDescription>
        </DialogHeader>
        {/* mounted only while open, so every opening starts from an empty form */}
        <CreateUserForm
          onCreated={(user) => {
            onCreated(user);
            onOpenChange(false);
          }}
        />
      </DialogContent>
    </Dialog>
  );
}

function CreateUserForm({ onCreated }: { onCreated: (user: UserAccount) => void }) {
  const [userName, setUserName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);

  const emailValid = EMAIL.test(email.trim());
  const passwordValid = password.length >= 8 && password.length <= 72;
  const canSubmit = userName.trim() !== "" && emailValid && passwordValid && !busy;

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!canSubmit) return;
    setBusy(true);
    setError(null);
    try {
      const body: CreateUserRequest = {
        userName: userName.trim(),
        userEmail: email.trim(),
        password,
      };
      const created = await api<UserAccount>("/api/users", {
        method: "POST",
        body: JSON.stringify(body),
      });
      toast.success(`User ${created.userName} created`);
      onCreated(created);
    } catch (e) {
      setError(e);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-1.5">
        <Label htmlFor="user-name">User name</Label>
        <Input
          id="user-name"
          maxLength={50}
          autoComplete="off"
          value={userName}
          onChange={(e) => setUserName(e.target.value)}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="user-email">Email</Label>
        <Input
          id="user-email"
          type="email"
          maxLength={100}
          autoComplete="off"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        {email !== "" && !emailValid && (
          <p className="text-sm text-destructive">Enter a valid email address.</p>
        )}
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="user-password">Password</Label>
        <Input
          id="user-password"
          type="password"
          maxLength={72}
          autoComplete="new-password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
        />
        <p
          className={
            password !== "" && !passwordValid
              ? "text-sm text-destructive"
              : "text-sm text-muted-foreground"
          }
        >
          8 to 72 characters.
        </p>
      </div>

      <ErrorAlert error={error} />

      <Button type="submit" disabled={!canSubmit}>
        {busy ? "Creating..." : "Add user"}
      </Button>
    </form>
  );
}
