import { Timestamp } from "@/components/timestamp";
import type { TimelineView } from "@/lib/incidents";
import { describeEntry } from "./describe-entry";

/** Entries are listed as given: newest first. */
export function Timeline({ entries }: { entries: TimelineView[] }) {
  return (
    <section
      aria-labelledby="timeline-title"
      className="grid gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="timeline-title" className="text-lg font-semibold">
        Timeline
      </h2>
      <ol className="grid gap-3">
        {entries.map((entry) => (
          <li key={entry.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
            <p className="break-words">{describeEntry(entry)}</p>
            <p className="text-[13px] text-muted-foreground">
              {entry.author.name} · <Timestamp value={entry.createdAt} />
            </p>
          </li>
        ))}
      </ol>
    </section>
  );
}
