"use client";

import { cn } from "@/lib/utils";
import { useLive } from "./live-provider";
import { formatTime } from "./stale-banner";

export function FreshnessIndicator() {
  const { stale, lastUpdatedAt } = useLive();
  return (
    <p className={cn("text-[13px]", stale ? "font-semibold" : "text-muted-foreground")}>
      {stale
        ? `Not updating · last updated ${formatTime(lastUpdatedAt)}`
        : "Live · updated just now"}
    </p>
  );
}
