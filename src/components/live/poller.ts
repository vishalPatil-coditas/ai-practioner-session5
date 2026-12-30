import { apiFetch } from "@/components/api-client";

const INTERVAL_MS = 10_000;
const FAILURES_UNTIL_STALE = 2;

export type LiveStatus = { stale: boolean; lastUpdatedAt: Date };

type Options = {
  url: string;
  /** The token of what is on screen now. */
  token(): string;
  onChange(): void;
  onStatus(status: LiveStatus): void;
};

/**
 * Checks the revision token every 10 seconds, and at once when the tab becomes visible or the
 * connection returns. The baseline is the token on screen, so a refresh that did not apply is
 * asked for again.
 */
export function createPoller({ url, token, onChange, onStatus }: Options) {
  let lastUpdatedAt = new Date();
  let timer: ReturnType<typeof setTimeout>;
  let failures = 0;
  let outages = 0;
  let busy = false;
  let again = false;
  let stopped = false;

  const report = (stale: boolean) => onStatus({ stale, lastUpdatedAt });

  async function check(): Promise<void> {
    if (busy) {
      again = true;
      return;
    }
    busy = true;
    clearTimeout(timer);
    const outagesBefore = outages;
    const result = await apiFetch<{ token?: string }>(url, { cache: "no-store" });
    busy = false;
    if (stopped) return;

    const latest = result.ok ? result.data?.token : undefined;
    // An answer from before the browser went offline says nothing about now.
    if (typeof latest === "string" && outagesBefore === outages) {
      failures = 0;
      lastUpdatedAt = new Date();
      report(false);
      if (latest !== token()) onChange();
    } else if (++failures >= FAILURES_UNTIL_STALE) {
      report(true);
    }

    if (again) {
      again = false;
      void check();
    } else {
      timer = setTimeout(check, INTERVAL_MS);
    }
  }

  const checkNow = () => void check();
  const onVisibility = () => {
    if (document.visibilityState === "visible") checkNow();
  };
  const onOffline = () => {
    outages++;
    failures = FAILURES_UNTIL_STALE;
    report(true);
  };

  document.addEventListener("visibilitychange", onVisibility);
  window.addEventListener("online", checkNow);
  window.addEventListener("offline", onOffline);
  timer = setTimeout(check, INTERVAL_MS);

  return {
    checkNow,
    stop() {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("online", checkNow);
      window.removeEventListener("offline", onOffline);
    },
  };
}
