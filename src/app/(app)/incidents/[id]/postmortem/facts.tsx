import type { ReactNode } from "react";
import { StatusUpdateList } from "@/components/status/status-update-list";
import { TimelineList } from "@/components/timeline/timeline";
import { Timestamp } from "@/components/timestamp";
import { OUTCOME_LABELS, STATUS_LABELS } from "@/lib/current-picture";
import { formatSpan } from "@/lib/duration";
import { personLabel } from "@/lib/incidents";
import type { PostmortemView } from "@/lib/postmortem";

const NONE_RECORDED = "None recorded";
const textClass = "wrap-anywhere whitespace-pre-wrap";

/** What the incident record says now. Nothing here is edited on this page. */
export function PostmortemFacts({ postmortem }: { postmortem: PostmortemView }) {
  const { incident, attempts, actions, statusUpdates, timeline } = postmortem;
  const { declaredAt, resolvedAt, durationSeconds, lead, commsOwner } = incident;
  return (
    <section
      aria-labelledby="facts-title"
      className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="facts-title" className="text-lg font-semibold">
        Facts from the incident
      </h2>
      <p className="text-[13px] text-muted-foreground">
        Read from the incident record. To correct them, reopen the incident.
      </p>
      <dl className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Fact term="Declared">
          <Timestamp value={declaredAt} />
        </Fact>
        <Fact term="Resolved">
          {resolvedAt ? <Timestamp value={resolvedAt} /> : "Not resolved"}
        </Fact>
        <Fact term="Duration">
          {durationSeconds === null ? "Not resolved" : formatSpan(durationSeconds * 1000)}
        </Fact>
        <Fact term="Lead">{personLabel(lead)}</Fact>
        <Fact term="Communications owner">
          {commsOwner ? personLabel(commsOwner) : NONE_RECORDED}
        </Fact>
      </dl>
      <dl className="grid grid-cols-1 gap-3">
        <Fact term="Impact">{incident.impact || NONE_RECORDED}</Fact>
        <Fact term="Current understanding">{incident.understanding || NONE_RECORDED}</Fact>
      </dl>
      <div>
        <Collapsed title="Attempted fixes" count={attempts.length}>
          <ul className="grid grid-cols-1 gap-3">
            {attempts.map(({ id, description, outcome, author, createdAt }) => (
              <li key={id}>
                <p className={textClass}>{description}</p>
                <p className="text-[13px] wrap-anywhere text-muted-foreground">
                  {OUTCOME_LABELS[outcome]} · {author.name} · <Timestamp value={createdAt} />
                </p>
              </li>
            ))}
          </ul>
        </Collapsed>
        <Collapsed title="Actions" count={actions.length}>
          <ul className="grid grid-cols-1 gap-3">
            {actions.map(({ id, description, status, owner, createdAt }) => (
              <li key={id}>
                <p className={textClass}>{description}</p>
                <p className="text-[13px] wrap-anywhere text-muted-foreground">
                  {STATUS_LABELS[status]} · Owner: {personLabel(owner)} ·{" "}
                  <Timestamp value={createdAt} />
                </p>
              </li>
            ))}
          </ul>
        </Collapsed>
        <Collapsed title="Status updates" count={statusUpdates.length}>
          <StatusUpdateList updates={statusUpdates} emptyText={NONE_RECORDED} />
        </Collapsed>
        <Collapsed title="Timeline" count={timeline.length}>
          <TimelineList entries={timeline} />
        </Collapsed>
      </div>
    </section>
  );
}

function Fact({ term, children }: { term: string; children: ReactNode }) {
  return (
    <div>
      <dt className="font-semibold">{term}</dt>
      <dd className={textClass}>{children}</dd>
    </div>
  );
}

type CollapsedProps = { title: string; count: number; children: ReactNode };

/** Stays open or closed through a live update. */
function Collapsed({ title, count, children }: CollapsedProps) {
  return (
    <details className="border-t border-border">
      <summary className="cursor-pointer py-2 font-semibold">
        {title} ({count})
      </summary>
      <div className="pb-3">
        {count ? children : <p className="text-muted-foreground">{NONE_RECORDED}</p>}
      </div>
    </details>
  );
}
