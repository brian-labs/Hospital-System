"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { AppShell } from "@/components/app-shell";
import { ErrorAlert } from "@/components/error-alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { api } from "@/lib/api";
import type { Patient } from "@/lib/types";
import { useSession } from "@/lib/useSession";

// These mirror the backend rules for convenience. The API stays the authority.
const KENYA_PHONE = /^(?:\+254|254|0)[17]\d{8}$/;
const NATIONAL_ID = /^\d{7,8}$/;

const schema = z.object({
  fullName: z.string().trim().min(1, "Full name is required").max(100, "At most 100 characters"),
  dateOfBirth: z
    .string()
    .min(1, "Date of birth is required")
    .refine((value) => value < new Date().toISOString().slice(0, 10), "Must be in the past"),
  gender: z.enum(["MALE", "FEMALE", "OTHER"]),
  phone: z.string().trim().regex(KENYA_PHONE, "Use a Kenyan number such as 0712345678"),
  nationalId: z.string().trim().regex(NATIONAL_ID, "National ID must be 7 or 8 digits"),
  emergencyContact: z
    .string()
    .trim()
    .min(1, "Emergency contact is required")
    .max(50, "At most 50 characters"),
});

type FormValues = z.infer<typeof schema>;

const DEFAULTS: FormValues = {
  fullName: "",
  dateOfBirth: "",
  gender: "FEMALE",
  phone: "",
  nationalId: "",
  emergencyContact: "",
};

function FieldError({ message }: { message?: string }) {
  return message ? <p className="text-sm text-destructive">{message}</p> : null;
}

export default function NewPatientPage() {
  const session = useSession();
  const [serverError, setServerError] = useState<unknown>(null);
  const [created, setCreated] = useState<Patient | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: DEFAULTS });

  if (!session) return null;

  async function onSubmit(values: FormValues) {
    setServerError(null);
    try {
      const patient = await api<Patient>("/api/patients", {
        method: "POST",
        body: JSON.stringify(values),
      });
      setCreated(patient);
      toast.success(`Registered ${patient.fullName} (${patient.mrn})`);
    } catch (e) {
      setServerError(e);
    }
  }

  if (created) {
    return (
      <AppShell session={session}>
        <Card className="bg-background">
          <CardHeader>
            <CardTitle className="text-xl">Patient registered</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p>
              {created.fullName} was registered with MRN <strong>{created.mrn}</strong>.
            </p>
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  reset(DEFAULTS);
                  setCreated(null);
                }}
              >
                Register another
              </Button>
              <Link href="/patients" className={buttonVariants({ variant: "outline" })}>
                Back to patients
              </Link>
            </div>
          </CardContent>
        </Card>
      </AppShell>
    );
  }

  return (
    <AppShell session={session}>
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Register patient</h1>
        <Link href="/patients" className={buttonVariants({ variant: "outline" })}>
          Cancel
        </Link>
      </div>

      <Card className="bg-background">
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-4" noValidate>
            <ErrorAlert error={serverError} />

            <div className="space-y-1.5">
              <Label htmlFor="fullName">Full name</Label>
              <Input id="fullName" {...register("fullName")} />
              <FieldError message={errors.fullName?.message} />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="dateOfBirth">Date of birth</Label>
                <Input id="dateOfBirth" type="date" {...register("dateOfBirth")} />
                <FieldError message={errors.dateOfBirth?.message} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="gender">Gender</Label>
                <select
                  id="gender"
                  className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm"
                  {...register("gender")}
                >
                  <option value="FEMALE">Female</option>
                  <option value="MALE">Male</option>
                  <option value="OTHER">Other</option>
                </select>
                <FieldError message={errors.gender?.message} />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" placeholder="0712345678" {...register("phone")} />
                <FieldError message={errors.phone?.message} />
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="nationalId">National ID</Label>
                <Input id="nationalId" inputMode="numeric" {...register("nationalId")} />
                <FieldError message={errors.nationalId?.message} />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="emergencyContact">Emergency contact</Label>
              <Input
                id="emergencyContact"
                placeholder="Name and phone"
                {...register("emergencyContact")}
              />
              <FieldError message={errors.emergencyContact?.message} />
            </div>

            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting ? "Saving..." : "Register patient"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </AppShell>
  );
}
