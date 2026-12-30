import type { Metadata } from "next";
import { Suspense } from "react";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { LiveProvider } from "@/components/live/live-provider";
import { hasRole } from "@/server/auth/roles";
import { requirePageUser } from "@/server/auth/session";
import { getListToken } from "@/server/incidents/revision";
import { FollowUpList, FollowUpListSkeleton } from "./follow-up-list";
import { RefetchOnCheck } from "./refetch-on-check";

export const metadata: Metadata = { title: "Follow-ups · Incident Response" };

export default async function FollowUpsPage() {
  const user = await requirePageUser({ returnTo: "/follow-ups" });
  // Read before the list, so that a change made between the two reads is still announced.
  const token = await getListToken();
  return (
    <LiveProvider url="/api/incidents/revision" token={token}>
      <RefetchOnCheck />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Follow-ups</h1>
        <FreshnessIndicator />
      </div>
      {/* Inside the page, so that the redirect above is still a real one. */}
      <Suspense fallback={<FollowUpListSkeleton />}>
        <FollowUpList canComplete={hasRole(user, "member")} />
      </Suspense>
    </LiveProvider>
  );
}
