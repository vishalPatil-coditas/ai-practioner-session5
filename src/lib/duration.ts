const MINUTE_MS = 60_000;

/** A length of time in its two largest units, such as "3 h 5 min". */
export function formatSpan(ms: number): string {
  const minutes = Math.floor(ms / MINUTE_MS);
  if (minutes < 1) return "under 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

/** Whole seconds from declaration to resolution. Null while the incident is not resolved. */
export function durationSeconds(declaredAt: string, resolvedAt: string | null): number | null {
  if (resolvedAt === null) return null;
  return Math.floor((Date.parse(resolvedAt) - Date.parse(declaredAt)) / 1000);
}
