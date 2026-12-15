const KES = new Intl.NumberFormat("en-KE", { style: "currency", currency: "KES" });

/** 1500 -> "Ksh 1,500.00" (Kenyan shilling, as formatted for the en-KE locale) */
export function money(value: number): string {
  return KES.format(value);
}

/** An ISO instant from the API, shown in the user's own time zone. */
export function dateTime(iso: string): string {
  return new Date(iso).toLocaleString("en-KE", { dateStyle: "medium", timeStyle: "short" });
}


/** A calendar date like "2024-03-15" from the API, shown as "15 Mar 2024" (no time zone shift). */
export function dateOnly(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  return new Date(year, month - 1, day).toLocaleDateString("en-KE", { dateStyle: "medium" });
}
