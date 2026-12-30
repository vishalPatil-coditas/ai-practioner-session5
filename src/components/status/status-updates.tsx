import type { ComponentProps } from "react";
import type { StatusUpdateView } from "@/lib/status";
import { StatusComposer } from "./status-composer";
import { StatusUpdateList } from "./status-update-list";

type Props = ComponentProps<typeof StatusComposer> & {
  /** Newest first. */
  updates: StatusUpdateView[];
};

/** The incident page's status updates: the composer above the list. */
export function StatusUpdates({ updates, ...composer }: Props) {
  return (
    <section
      id="s-updates"
      tabIndex={-1}
      aria-labelledby="updates-title"
      className="grid scroll-mt-20 grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="updates-title" className="text-lg font-semibold">
        Status updates
      </h2>
      <StatusComposer {...composer} />
      <StatusUpdateList
        updates={updates}
        emptyText={
          composer.canEdit ? "No status update yet. Post the first one above." : "None recorded"
        }
      />
    </section>
  );
}
