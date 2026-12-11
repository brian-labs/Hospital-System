 import { ApiRequestError } from "./api";

/** One readable line for toasts and inline messages. */
export function errorMessage(error: unknown): string {
  if (error instanceof ApiRequestError) {
    return error.details.length > 0
      ? `${error.message}: ${error.details.join("; ")}`
      : error.message;
  }
  return "Something went wrong";
}
