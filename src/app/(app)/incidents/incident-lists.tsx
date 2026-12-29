import type { ReactNode } from "react";
import { PracticeBadge, SeverityBadge, StatusBadge } from "@/components/badges";
import { type Column, DataList } from "@/components/data-list";
import { TextLink } from "@/components/text-link";
import { Timestamp } from "@/components/timestamp";
import { type IncidentSummary, personLabel } from "@/lib/incidents";
import { listIncidents } from "@/server/incidents/queries";

const COLUMNS: Column<IncidentSummary>[] = [
  { header: "Severity", cell: ({ severity }) => <SeverityBadge severity={severity} /> },
  {
    header: "Title",
    cell: ({ id, title, isPractice }) => (
      <div className="flex flex-wrap items-center gap-2">
        <TextLink href={`/incidents/${id}`} className="max-sm:wrap-anywhere">
          {title}
        </TextLink>
        {isPractice && <PracticeBadge />}
      </div>
    ),
  },
  { header: "Status", cell: ({ status }) => <StatusBadge status={status} /> },
  { header: "Lead", cell: ({ lead }) => personLabel(lead) },
  { header: "Declared", cell: ({ declaredAt }) => <Timestamp value={declaredAt} /> },
];

export async function IncidentLists({ canDeclare }: { canDeclare: boolean }) {
  const { open, resolved } = await listIncidents();
  return (
    <>
      <IncidentList title="Open" incidents={open}>
        No open incidents.{" "}
        {canDeclare && <TextLink href="/incidents/new">Declare an incident</TextLink>}
      </IncidentList>
      <IncidentList title="Resolved" incidents={resolved}>
        No resolved incidents.
      </IncidentList>
    </>
  );
}

function IncidentList({
  title,
  incidents,
  children,
}: {
  title: string;
  incidents: IncidentSummary[];
  /** Shown when there are none. */
  children: ReactNode;
}) {
  return (
    <section className="grid gap-3 rounded-lg border border-border bg-card p-3">
      <h2 className="text-lg font-semibold">{title}</h2>
      {incidents.length ? (
        <DataList
          label={`${title} incidents`}
          columns={COLUMNS}
          rows={incidents}
          rowKey={(incident) => incident.id}
        />
      ) : (
        <p className="text-muted-foreground">{children}</p>
      )}
    </section>
  );
}

export function IncidentListsSkeleton() {
  return (
    <div role="status" aria-label="Loading incidents" className="grid gap-4">
      {["Open", "Resolved"].map((title) => (
        <div key={title} className="grid gap-3 rounded-lg border border-border bg-card p-3">
          <div className="h-6 w-24 animate-pulse rounded bg-muted" />
          <div className="h-10 animate-pulse rounded bg-muted" />
          <div className="h-10 animate-pulse rounded bg-muted" />
        </div>
      ))}
    </div>
  );
}
