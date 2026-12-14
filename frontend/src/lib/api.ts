import { clearSession, loadSession } from "./session";
import type { ApiError, ApiResponse } from "./types";

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8080";

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details: string[];

  constructor(status: number, code: string, message: string, details: string[] = []) {
    super(message);
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const session = loadSession();
  const headers = new Headers(init.headers);
  headers.set("Accept", "application/json");
  if (init.body) headers.set("Content-Type", "application/json");
  if (session) headers.set("Authorization", `Bearer ${session.token}`);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { ...init, headers });
  } catch {
    throw new ApiRequestError(0, "NETWORK_ERROR", "Cannot reach the server. Is the API running?");
  }

  if (response.status === 401 && session) {
    // token expired (they last 60 minutes): send the user back to login
    clearSession();
    // full reload on purpose: it also drops any in-memory state
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.href = "/login";
  }

  if (!response.ok) {
    let error: Partial<ApiError> = {};
    try {
      error = (await response.json()) as Partial<ApiError>;
    } catch {
      // the body was not JSON
    }
    throw new ApiRequestError(
      response.status,
      error.code ?? "UNKNOWN_ERROR",
      error.message ?? `Request failed (${response.status})`,
      error.details ?? [],
    );
  }
 // 204 No Content (for example deleting a schedule block) has no body to parse
  if (response.status === 204) return undefined as T; 

  const body = (await response.json()) as ApiResponse<T>;
  return body.data;
}
