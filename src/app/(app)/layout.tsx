import { randomUUID } from "node:crypto";
import type { ReactNode } from "react";
import { Announcer } from "@/components/announcer";
import { SessionRefresh } from "@/components/app-shell/session-refresh";
import { TopBar } from "@/components/app-shell/top-bar";
import { OverdueBanner } from "@/components/status/overdue-banner";
import { hasRole } from "@/server/auth/roles";
import { getPageUser } from "@/server/auth/session";

/** Only draws the shell. Each page checks access itself with `requirePageUser`. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const user = await getPageUser();
  if (!user) return children;
  return (
    <Announcer>
      <SessionRefresh />
      <TopBar role={user.role} />
      <main className="mx-auto grid max-w-[1200px] gap-4 p-4">
        {/* Only those who can post are prompted. */}
        {hasRole(user, "member") && <OverdueBanner renderId={randomUUID()} />}
        {children}
      </main>
    </Announcer>
  );
}
