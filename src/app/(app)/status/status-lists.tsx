import { StatusCard } from "@/components/status/status-card";
import type { StatusPageIncident } from "@/lib/status";
import { getStatusPage } from "@/server/status/status-page";

export async function StatusLists() {
  const { open, resolved } = await getStatusPage();
  return (
    <>
      <StatusList id="open" title="Open" incidents={open} emptyText="No open incidents." />
      <StatusList
        id="resolved"
        title="Resolved in the last 7 days"
        incidents={resolved}
        emptyText="No incidents resolved in the last 7 days."
      />
    </>
  );
}

function StatusList({
  id,
  title,
  incidents,
  emptyText,
}: {
  id: string;
  title: string;
  incidents: StatusPageIncident[];
  emptyText: string;
}) {
  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-3">
      <h2 id={`${id}-title`} className="text-lg font-semibold">
        {title}
      </h2>
      {incidents.length ? (
        incidents.map((incident) => <StatusCard key={incident.id} incident={incident} />)
      ) : (
        <p className="text-muted-foreground">{emptyText}</p>
      )}
    </section>
  );
}

export function StatusListsSkeleton() {
  return (
    <div role="status" aria-label="Loading status" className="grid gap-3">
      <div className="h-6 w-24 animate-pulse rounded bg-muted" />
      <div className="h-24 animate-pulse rounded-lg bg-muted" />
      <div className="h-24 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
