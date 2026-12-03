const gbp0 = new Intl.NumberFormat("en-GB", {
  style: "currency",
  currency: "GBP",
  maximumFractionDigits: 0,
});

export function formatGBP(value: number): string {
  return gbp0.format(value);
}

export function todayISO(): string {
  return new Date().toISOString().slice(0, 10);
}

/** True when an ISO date is today or in the past (and non-empty). */
export function isDueToday(iso: string): boolean {
  if (!iso) return false;
  return iso <= todayISO();
}

export function formatDate(iso: string): string {
  if (!iso) return "—";
  const d = new Date(iso + "T00:00:00");
  if (isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
}
