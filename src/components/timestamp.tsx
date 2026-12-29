"use client";

import { useSyncExternalStore } from "react";

const TICK_MS = 15_000;
const MINUTE_MS = 60_000;

function subscribe(onTick: () => void) {
  const timer = setInterval(onTick, TICK_MS);
  return () => clearInterval(timer);
}

/** The time now, or null on the server, which does not know the reader's time zone. */
function useNow(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => Math.floor(Date.now() / TICK_MS) * TICK_MS,
    () => null,
  );
}

function age(ms: number): string {
  const minutes = Math.floor(ms / MINUTE_MS);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.floor(hours / 24);
  return days === 1 ? "1 day ago" : `${days} days ago`;
}

function span(ms: number): string {
  const minutes = Math.floor(ms / MINUTE_MS);
  if (minutes < 1) return "under 1 min";
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h ${minutes % 60} min`;
  return `${Math.floor(hours / 24)} d ${hours % 24} h`;
}

/** Local 24-hour time and relative age, such as "14:32 · 8 min ago". */
export function Timestamp({ value }: { value: string }) {
  const now = useNow();
  const date = new Date(value);
  return (
    <time dateTime={value}>
      {now !== null &&
        `${date.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" })} · ${age(now - date.getTime())}`}
    </time>
  );
}

/** How long from `from` until `to`, or until now while `to` is null. */
export function Duration({ from, to }: { from: string; to: string | null }) {
  const now = useNow();
  const end = to === null ? now : Date.parse(to);
  return <span>{now !== null && end !== null && span(end - Date.parse(from))}</span>;
}
