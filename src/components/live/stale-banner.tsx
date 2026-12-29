/** Local 24-hour time, such as 14:32. */
export function formatTime(value: Date): string {
  return value.toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
}

/** Pinned to the bottom of the window while checks fail. The spacer keeps content reachable. */
export function StaleBanner({ lastUpdatedAt }: { lastUpdatedAt: Date }) {
  return (
    <>
      <div aria-hidden className="h-12" />
      <div
        role="status"
        className="fixed inset-x-0 bottom-0 z-30 bg-warning px-4 py-2 text-center font-semibold text-warning-foreground"
      >
        Not updating. Last updated {formatTime(lastUpdatedAt)}
      </div>
    </>
  );
}
