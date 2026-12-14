"use client";

import { useEffect, useState } from "react";
import { api } from "./api";
import type { Doctor, PageResponse, Patient } from "./types";

/** All doctors, loaded once. Used for dropdowns and to show names next to ids. */
export function useDoctors(enabled: boolean): {
  doctors: Doctor[];
  error: unknown;
  /** true once the request has finished, successfully or not */
  loaded: boolean;
} {
  const [doctors, setDoctors] = useState<Doctor[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    api<PageResponse<Doctor>>("/api/doctors?size=100")
      .then((page) => {
        if (!cancelled) setDoctors(page.content);
      })
      .catch((e) => {
        if (!cancelled) setError(e);
      })
      .finally(() => {
        if (!cancelled) setLoaded(true);
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);
  return { doctors, error, loaded };
}

/**
 * Looks up patients by id (appointments only carry ids). A patient that cannot be read
 * is stored as null, so a failed lookup is not retried forever.
 */
export function usePatientLookup(
  ids: number[],
  enabled: boolean,
): Record<number, Patient | null> {
  const [found, setFound] = useState<Record<number, Patient | null>>({});
  const key = [...new Set(ids)].sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!enabled || key === "") return;
    const missing = key
      .split(",")
      .map(Number)
      .filter((id) => !(id in found));
    if (missing.length === 0) return;

    let cancelled = false;
    Promise.all(
      missing.map((id) =>
        api<Patient>(`/api/patients/${id}`)
          .then((patient) => [id, patient] as const)
          .catch(() => [id, null] as const),
      ),
    ).then((entries) => {
      if (!cancelled) setFound((previous) => ({ ...previous, ...Object.fromEntries(entries) }));
    });

    return () => {
      cancelled = true;
    };
  }, [key, enabled, found]);

  return found;
}
