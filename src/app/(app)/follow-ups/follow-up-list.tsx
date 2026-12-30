import { PracticeBadge } from "@/components/badges";
import { type Column, DataList } from "@/components/data-list";
import { FollowUpStatusBadge, formatDay } from "@/components/follow-ups/follow-up-status";
import { MarkDone } from "@/components/follow-ups/mark-done";
import { TextLink } from "@/components/text-link";
import { type FollowUpItem, onTimeLine } from "@/lib/follow-ups";
import { personLabel } from "@/lib/incidents";
import { type ShownFollowUp, withCompletionDay } from "@/server/followups/completion-day";
import { listFollowUps } from "@/server/followups/queries";

type Row = ShownFollowUp<FollowUpItem>;

const COLUMNS: Column<Row>[] = [
  {
    header: "Follow-up",
    cell: ({ description, incident }) => (
      <TextLink href={`/incidents/${incident.id}/postmortem`} className="wrap-anywhere">
        {description}
      </TextLink>
    ),
  },
  {
    header: "Incident",
    cell: ({ incident }) => (
      <div className="flex flex-wrap items-center gap-2">
        <span className="wrap-anywhere">{incident.title}</span>
        {incident.isPractice && <PracticeBadge />}
      </div>
    ),
  },
  {
    header: "Owner",
    cell: ({ owner }) => <span className="wrap-anywhere">{personLabel(owner)}</span>,
  },
  {
    header: "Due",
    cell: ({ dueDate }) => <span className="whitespace-nowrap">{formatDay(dueDate)}</span>,
  },
  {
    header: "Status",
    cell: ({ state, completedOn }) => (
      <FollowUpStatusBadge state={state} completedOn={completedOn} />
    ),
  },
];

const ACTION_COLUMN: Column<Row> = {
  header: "Action",
  cell: (followUp) => <MarkDone incidentId={followUp.incident.id} followUp={followUp} />,
};

export async function FollowUpList({ canComplete }: { canComplete: boolean }) {
  const { items, onTime } = await listFollowUps();
  return (
    <section className="grid gap-3 rounded-lg border border-border bg-card p-3">
      <p>{onTimeLine(onTime)}</p>
      {items.length > 0 ? (
        <DataList
          label="Follow-ups"
          columns={canComplete ? [...COLUMNS, ACTION_COLUMN] : COLUMNS}
          rows={withCompletionDay(items)}
          rowKey={(followUp) => followUp.id}
        />
      ) : (
        <p className="text-muted-foreground">No follow-ups</p>
      )}
    </section>
  );
}

export function FollowUpListSkeleton() {
  return (
    <div
      role="status"
      aria-label="Loading follow-ups"
      className="grid gap-3 rounded-lg border border-border bg-card p-3"
    >
      <div className="h-6 w-64 max-w-full animate-pulse rounded bg-muted" />
      <div className="h-10 animate-pulse rounded bg-muted" />
      <div className="h-10 animate-pulse rounded bg-muted" />
    </div>
  );
}
