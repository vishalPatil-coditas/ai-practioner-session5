import type { Severity } from "@/lib/incidents";

export function isMajor(severity: Severity): boolean {
  return severity !== "SEV3";
}

/** The new `majorSince`: kept while major, set on becoming major, cleared otherwise. */
export function majorSinceFor(severity: Severity, current: Date | null, now: Date): Date | null {
  return isMajor(severity) ? (current ?? now) : null;
}
