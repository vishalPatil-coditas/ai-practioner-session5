import type { Metadata } from "next";
import { requirePageUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Status · Incident Response" };

// F05 replaces this placeholder.
export default async function StatusPage() {
  await requirePageUser({ returnTo: "/status" });
  return (
    <>
      <h1 className="text-2xl font-semibold">Status</h1>
      <p className="text-muted-foreground">No open incidents.</p>
    </>
  );
}
