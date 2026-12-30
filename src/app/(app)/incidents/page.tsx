import type { Metadata } from "next";
import { Suspense } from "react";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { IncidentLists, IncidentListsSkeleton } from "./incident-lists";

export const metadata: Metadata = { title: "Incidents · Incident Response" };

export default async function IncidentsPage() {
  const user = await requirePageUser({ returnTo: "/incidents" });
  return (
    <>
      <h1 className="text-2xl font-semibold">Incidents</h1>
      {/* Inside the page, so that the redirect above is still a real one. */}
      <Suspense fallback={<IncidentListsSkeleton />}>
        <IncidentLists canDeclare={hasRole(user, "member")} />
      </Suspense>
    </>
  );
}
