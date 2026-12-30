"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { type MouseEvent, useEffect, useState } from "react";
import { apiFetch } from "@/components/api-client";
import { PracticeBadge } from "@/components/badges";
import type { OverdueUpdate } from "@/lib/status";

const INTERVAL_MS = 10_000;
const LINK_CLASS =
  "inline-flex min-h-10 items-center rounded font-semibold underline outline-offset-2 focus-visible:outline-2 focus-visible:outline-ring sm:min-h-0";

/**
 * Goes to the composer on the page already open. A history entry the browser makes for a fragment
 * link is one the Next router ignores on Back, so the entry is pushed through it here.
 */
function jumpToComposer(event: MouseEvent) {
  // A click that opens a new tab or window stays the browser's.
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  const method = window.location.hash === "#post-update" ? "replaceState" : "pushState";
  window.history[method](null, "", "#post-update");
  // For the page to react to, also when the address already had the fragment.
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

/**
 * One line for each overdue incident the signed-in person has to report on. Asks every 10
 * seconds, on navigation, and whenever `renderId` changes: each server render has its own, so a
 * page that refreshes after a change, such as a post, asks at once.
 */
export function OverdueBanner({ renderId }: { renderId: string }) {
  const pathname = usePathname();
  const [items, setItems] = useState<OverdueUpdate[]>([]);

  useEffect(() => {
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;

    async function check() {
      const result = await apiFetch<{ items: OverdueUpdate[] }>("/api/me/overdue-updates", {
        cache: "no-store",
      });
      if (stopped) return;
      // A failed or unreadable answer says nothing, so what was last known stays.
      if (result.ok && result.data?.items) setItems(result.data.items);
      timer = setTimeout(check, INTERVAL_MS);
    }

    void check();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [pathname, renderId]);

  return (
    // Always present, so that a prompt that appears is announced. Takes no room while empty.
    <div role="status" className="grid gap-2 empty:sr-only">
      {items.map(({ incidentId, title, isPractice }) => {
        const path = `/incidents/${incidentId}`;
        return (
          <p
            key={incidentId}
            className="flex flex-wrap items-center gap-x-2 rounded-lg bg-warning px-3 py-2 text-warning-foreground"
          >
            <span className="wrap-anywhere min-w-0">Status update overdue on “{title}”.</span>{" "}
            {isPractice && (
              <>
                <PracticeBadge />{" "}
              </>
            )}
            {pathname === path ? (
              <a href="#post-update" onClick={jumpToComposer} className={LINK_CLASS}>
                Post an update
              </a>
            ) : (
              <Link href={`${path}#post-update`} className={LINK_CLASS}>
                Post an update
              </Link>
            )}
          </p>
        );
      })}
    </div>
  );
}
