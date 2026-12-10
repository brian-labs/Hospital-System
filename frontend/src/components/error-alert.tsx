import { ApiRequestError } from "@/lib/api";

export function ErrorAlert({ error }: { error: unknown }) {
  if (!error) return null;
  const message = error instanceof ApiRequestError ? error.message : "Something went wrong";
  const details = error instanceof ApiRequestError ? error.details : [];

  return (
    <div
      role="alert"
      className="rounded-md border border-destructive/50 px-3 py-2 text-sm text-destructive"
    >
      {message}
      {details.length > 0 && (
        <ul className="mt-1 list-disc pl-5">
          {details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
