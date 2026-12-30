import type { Metadata } from "next";
import { requirePageUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Incidents · Incident Response" };

// F02 replaces this placeholder.
export default async function IncidentsPage() {
  await requirePageUser({ returnTo: "/incidents" });
  return (
    <>
      <h1 className="text-2xl font-semibold">Incidents</h1>
      <p className="text-muted-foreground">No incidents yet.</p>
    </>
  );
}
