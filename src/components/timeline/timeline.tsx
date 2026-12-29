import type { ReactNode } from "react";
import { LinkedText } from "@/components/linked-text";
import { Timestamp } from "@/components/timestamp";
import type { TimelineView } from "@/lib/incidents";
import { cn } from "@/lib/utils";
import { describeEntry } from "./describe-entry";

/** Entries are listed as given: newest first. `children` sit above the list. */
export function Timeline({ entries, children }: { entries: TimelineView[]; children?: ReactNode }) {
  return (
    <section
      aria-labelledby="timeline-title"
      className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="timeline-title" className="text-lg font-semibold">
        Timeline
      </h2>
      {children}
      <TimelineList entries={entries} />
    </section>
  );
}

export function TimelineList({ entries }: { entries: TimelineView[] }) {
  return (
    <ol className="grid grid-cols-1 gap-3">
      {entries.map((entry) => (
        <li key={entry.id} className="border-b border-border pb-3 last:border-0 last:pb-0">
          <p
            className={cn(
              "wrap-anywhere whitespace-pre-wrap",
              // A link on its own is something to tap.
              entry.type === "link" && "[&_a]:inline-block [&_a]:py-2 sm:[&_a]:py-0",
            )}
          >
            <LinkedText text={describeEntry(entry)} />
          </p>
          {(entry.type === "impact_changed" || entry.type === "understanding_changed") && (
            <Change {...entry.details} />
          )}
          <p className="text-[13px] wrap-anywhere text-muted-foreground">
            {entry.author.name} · <Timestamp value={entry.createdAt} />
          </p>
        </li>
      ))}
    </ol>
  );
}

function Change(change: { old: string; new: string }) {
  return (
    <details>
      <summary className="cursor-pointer py-2 text-primary sm:py-0">Show change</summary>
      <dl className="my-1 grid grid-cols-1 gap-2 rounded-lg bg-muted p-3">
        {[
          ["Before", change.old],
          ["After", change.new],
        ].map(([term, text]) => (
          <div key={term}>
            <dt className="font-semibold">{term}</dt>
            <dd className="wrap-anywhere whitespace-pre-wrap">
              {text ? <LinkedText text={text} /> : "(empty)"}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
