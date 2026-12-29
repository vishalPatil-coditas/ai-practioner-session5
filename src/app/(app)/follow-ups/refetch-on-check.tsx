"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { useLive } from "@/components/live/live-provider";

/**
 * Fetches the page again after every successful check, not only when something has changed,
 * because a follow-up also turns overdue when the date does. Never while checks fail: a
 * refresh that gets no answer reloads the page.
 */
export function RefetchOnCheck() {
  const { stale, lastUpdatedAt } = useLive();
  const router = useRouter();
  const rendered = useRef(lastUpdatedAt);

  useEffect(() => {
    if (!stale && lastUpdatedAt !== rendered.current) router.refresh();
  }, [stale, lastUpdatedAt, router]);

  return null;
}
