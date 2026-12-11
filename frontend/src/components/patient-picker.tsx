"use client";

import { useState, type FormEvent } from "react";
import { ErrorAlert } from "@/components/error-alert";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { api } from "@/lib/api";
import type { PageResponse, Patient } from "@/lib/types";

/** Search by name, MRN or phone, then pick one patient from the results. */
export function PatientPicker({ onSelect }: { onSelect: (patient: Patient) => void }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<Patient[] | null>(null);
  const [error, setError] = useState<unknown>(null);

  async function search(event: FormEvent) {
    event.preventDefault();
    setError(null);
    try {
      const params = new URLSearchParams({ q: query.trim(), size: "5" });
      const page = await api<PageResponse<Patient>>(`/api/patients?${params.toString()}`);
      setResults(page.content);
    } catch (e) {
      setError(e);
    }
  }

  return (
    <div className="space-y-2">
      <form onSubmit={search} className="flex gap-2">
        <Input
          placeholder="Search by name, MRN or phone"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" variant="outline">
          Search
        </Button>
      </form>
      <ErrorAlert error={error} />
      {results && results.length === 0 && (
        <p className="text-sm text-muted-foreground">No patients found</p>
      )}
      {results && results.length > 0 && (
        <ul className="divide-y rounded-md border">
          {results.map((patient) => (
            <li key={patient.patientId}>
              <button
                type="button"
                className="flex w-full items-center justify-between px-3 py-2 text-left hover:bg-muted"
                onClick={() => onSelect(patient)}
              >
                <span className="font-medium">{patient.fullName}</span>
                <span className="font-mono text-xs text-muted-foreground">
                  {patient.mrn} · {patient.phone}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
