import type { Metadata } from "next";
import { Suspense } from "react";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { LiveProvider } from "@/components/live/live-provider";
import { requirePageUser } from "@/server/auth/session";
import { getListToken } from "@/server/incidents/revision";
import { StatusLists, StatusListsSkeleton } from "./status-lists";

export const metadata: Metadata = { title: "Status · Incident Response" };

export default async function StatusPage() {
  await requirePageUser({ returnTo: "/status" });
  // Read before the lists, so that a change made between the two reads is still picked up.
  const token = await getListToken();
  return (
    <LiveProvider url="/api/incidents/revision" token={token}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Status</h1>
        <FreshnessIndicator />
      </div>
      {/* Inside the page, so that the redirect above is still a real one. */}
      <Suspense fallback={<StatusListsSkeleton />}>
        <StatusLists />
      </Suspense>
    </LiveProvider>
  );
}
