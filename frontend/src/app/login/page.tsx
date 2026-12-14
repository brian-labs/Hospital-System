"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowRight,
  CalendarCheck,
  ClipboardPlus,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Receipt,
  ShieldCheck,
  Stethoscope,
  User,
  UserPlus,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, type KeyboardEvent } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import { saveSession } from "@/lib/session";
import type { LoginResponse } from "@/lib/types";

const schema = z.object({
  userName: z.string().trim().min(1, "Username is required"),
  password: z.string().min(1, "Password is required"),
});

type FormValues = z.infer<typeof schema>;

const workflow = [
  { icon: UserPlus, label: "Register" },
  { icon: CalendarCheck, label: "Book & check in" },
  { icon: ClipboardPlus, label: "Consult" },
  { icon: Receipt, label: "Bill & pay" },
];

function Logo({ className = "" }: { className?: string }) {
  return (
    <div className={`flex items-center gap-2.5 ${className}`}>
      <span className="grid size-10 place-items-center rounded-xl bg-white/15 ring-1 ring-white/25 backdrop-blur">
        <Stethoscope className="size-5" aria-hidden />
      </span>
      <span className="text-xl font-semibold tracking-tight">Hospital System</span>
    </div>
  );
}

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<unknown>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [capsLock, setCapsLock] = useState(false);
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  async function onSubmit(values: FormValues) {
    setError(null);
    try {
      const result = await api<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: JSON.stringify(values),
      });
      saveSession({
        token: result.token,
        userName: result.userName,
        permissions: result.permissions,
      });
      router.replace("/dashboard");
    } catch (e) {
      setError(e);
    }
  }

  function trackCapsLock(e: KeyboardEvent<HTMLInputElement>) {
    setCapsLock(e.getModifierState("CapsLock"));
  }

  return (
    <div className="grid min-h-screen flex-1 lg:grid-cols-[1fr_1fr]">
      {/* Brand panel */}
      <aside className="relative hidden overflow-hidden bg-gradient-to-br from-teal-700 via-teal-800 to-slate-900 p-10 text-white lg:flex lg:flex-col">
        {/* subtle medical-cross grid */}
        <svg
          aria-hidden
          className="absolute inset-0 h-full w-full opacity-[0.07]"
          xmlns="http://www.w3.org/2000/svg"
        >
          <defs>
            <pattern id="cross" width="48" height="48" patternUnits="userSpaceOnUse">
              <path d="M21 14h6v7h7v6h-7v7h-6v-7h-7v-6h7z" fill="currentColor" />
            </pattern>
          </defs>
          <rect width="100%" height="100%" fill="url(#cross)" />
        </svg>
        <div
          aria-hidden
          className="absolute -right-32 -top-32 size-96 rounded-full bg-teal-400/20 blur-3xl"
        />
        <div
          aria-hidden
          className="absolute -bottom-40 -left-20 size-[28rem] rounded-full bg-cyan-300/10 blur-3xl"
        />

        <Logo className="relative" />

        <div className="relative mt-auto max-w-lg space-y-10">
          <div className="space-y-3">
            <h1 className="text-5xl font-semibold leading-[1.1] tracking-tight">
              Every patient visit,
              <br />
              <span className="text-teal-200">one connected record.</span>
            </h1>
            <p className="text-lg leading-relaxed text-teal-50/90">
              Registration, appointments, consultations and billing in a single workspace for
              your whole care team.
            </p>
          </div>

          <ol className="grid grid-cols-4 gap-2">
            {workflow.map(({ icon: Icon, label }, i) => (
              <li key={label} className="relative flex flex-col items-center gap-2 text-center">
                {i < workflow.length - 1 && (
                  <span
                    aria-hidden
                    className="absolute left-[calc(50%+1.75rem)] top-6 h-px w-[calc(100%-3.5rem)] bg-white/25"
                  />
                )}
                <span className="grid size-12 place-items-center rounded-full bg-white/10 ring-1 ring-white/25">
                  <Icon className="size-5" aria-hidden />
                </span>
                <span className="text-sm font-medium text-white/90">{label}</span>
              </li>
            ))}
          </ol>
        </div>

        <p className="relative mt-12 flex items-center gap-2 text-sm text-teal-50/80">
          <ShieldCheck className="size-5" aria-hidden />
          Access is role-based and every action is audited.
        </p>
      </aside>

      {/* Form panel */}
      <main className="flex flex-col bg-background px-6 py-10 sm:px-10">
        <div className="flex items-center gap-2.5 text-teal-800 lg:hidden">
          <span className="grid size-9 place-items-center rounded-xl bg-teal-700 text-white">
            <Stethoscope className="size-5" aria-hidden />
          </span>
          <span className="text-xl font-semibold tracking-tight">Hospital System</span>
        </div>

        <div className="m-auto w-full max-w-md py-10">
          <div className="mb-8 space-y-2">
            <h2 className="text-3xl font-semibold tracking-tight text-slate-900">Welcome back</h2>
            <p className="text-base text-slate-600">
              Sign in with your staff account to continue.
            </p>
          </div>

          <form onSubmit={handleSubmit(onSubmit)} className="space-y-5" noValidate>
            <ErrorAlert error={error} />

            <div className="space-y-2">
              <Label htmlFor="userName" className="text-[0.9375rem] text-slate-800">Username</Label>
              <div className="relative">
                <User
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-slate-500"
                />
                <Input
                  id="userName"
                  autoComplete="username"
                  autoFocus
                  placeholder="e.g. reception"
                  aria-invalid={!!errors.userName}
                  className="h-12 pl-10 text-base md:text-base placeholder:text-slate-400 focus-visible:border-teal-600 focus-visible:ring-teal-600/20"
                  {...register("userName")}
                />
              </div>
              {errors.userName && (
                <p className="text-[0.9375rem] text-destructive">{errors.userName.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="password" className="text-[0.9375rem] text-slate-800">Password</Label>
              <div className="relative">
                <Lock
                  aria-hidden
                  className="pointer-events-none absolute left-3.5 top-1/2 size-[1.125rem] -translate-y-1/2 text-slate-500"
                />
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="••••••••"
                  aria-invalid={!!errors.password}
                  className="h-12 px-10 text-base md:text-base placeholder:text-slate-400 focus-visible:border-teal-600 focus-visible:ring-teal-600/20"
                  onKeyUp={trackCapsLock}
                  onKeyDown={trackCapsLock}
                  {...register("password", { onBlur: () => setCapsLock(false) })}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  aria-pressed={showPassword}
                  className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-md text-slate-500 transition-colors hover:bg-muted hover:text-foreground"
                >
                  {showPassword ? <EyeOff className="size-[1.125rem]" /> : <Eye className="size-[1.125rem]" />}
                </button>
              </div>
              {errors.password ? (
                <p className="text-[0.9375rem] text-destructive">{errors.password.message}</p>
              ) : (
                capsLock && <p className="text-[0.9375rem] font-medium text-amber-700">Caps Lock is on</p>
              )}
            </div>

            <Button
              type="submit"
              disabled={isSubmitting}
              className="group h-12 w-full text-base font-medium bg-teal-700 text-white shadow-sm hover:bg-teal-800"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="size-4 animate-spin" aria-hidden />
                  Signing in…
                </>
              ) : (
                <>
                  Sign in
                  <ArrowRight
                    className="size-4 transition-transform group-hover:translate-x-0.5"
                    aria-hidden
                  />
                </>
              )}
            </Button>
          </form>

          <p className="mt-8 text-center text-[0.9375rem] text-slate-600 text-balance">
            Forgot your password? Ask your system administrator to reset it.
          </p>
        </div>

        <p className="text-center text-sm text-slate-500">
          Hospital System · For authorised staff only
        </p>
      </main>
    </div>
  );
}
