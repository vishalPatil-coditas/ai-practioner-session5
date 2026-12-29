import type { ListFilters } from "@/server/incidents/filters";

/** What the filter bar's controls hold. An empty one means no search, or All. */
export type FilterValues = { q: string; status: string; severity: string; practice: string };

export const NO_FILTERS: FilterValues = { q: "", status: "", severity: "", practice: "" };

export function filterValues({ q, status, severity, practice }: ListFilters): FilterValues {
  return {
    q: q ?? "",
    status: status ?? "",
    severity: severity ?? "",
    practice: practice === undefined ? "" : String(practice),
  };
}

/** The address of the list with these filters. What is not set is left out. */
export function incidentsPath(values: FilterValues): string {
  const set = Object.entries({ ...values, q: values.q.trim() }).filter(([, value]) => value);
  return set.length ? `/incidents?${new URLSearchParams(set)}` : "/incidents";
}
