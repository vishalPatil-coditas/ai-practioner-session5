import type { Metadata } from "next";
import { Suspense } from "react";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { LiveProvider } from "@/components/live/live-provider";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { parseListFilters } from "@/server/incidents/filters";
import { getListToken } from "@/server/incidents/revision";
import { FilterBar } from "./filter-bar";
import { filterValues, incidentsPath } from "./filter-values";
import { IncidentLists, IncidentListsSkeleton } from "./incident-lists";

export const metadata: Metadata = { title: "Incidents · Incident Response" };

export default async function IncidentsPage({ searchParams }: PageProps<"/incidents">) {
  // Invalid values are ignored here; the API refuses them.
  const { filters } = parseListFilters(await searchParams);
  const applied = filterValues(filters);
  const user = await requirePageUser({ returnTo: incidentsPath(applied) });
  // Read before the lists, so that a change made between the two reads is still picked up.
  const token = await getListToken();
  return (
    <LiveProvider url="/api/incidents/revision" token={token}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Incidents</h1>
        <FreshnessIndicator />
      </div>
      <FilterBar applied={applied} />
      {/* Inside the page, so that the redirect above is still a real one. */}
      <Suspense fallback={<IncidentListsSkeleton />}>
        <IncidentLists filters={filters} canDeclare={hasRole(user, "member")} />
      </Suspense>
    </LiveProvider>
  );
}
