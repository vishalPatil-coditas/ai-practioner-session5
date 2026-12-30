import { PracticeBadge, SeverityBadge, StatusBadge } from "@/components/badges";
import { TextLink } from "@/components/text-link";
import { Timestamp } from "@/components/timestamp";
import type { StatusPageIncident } from "@/lib/status";
import { UpdateBody } from "./status-update-list";

export function StatusCard({ incident }: { incident: StatusPageIncident }) {
  const { id, title, severity, status, isPractice, latestUpdate } = incident;
  return (
    <article className="grid gap-2 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <SeverityBadge severity={severity} />
        {/* On phones the title takes its own line, below the badges. */}
        <h3 className="min-w-0 font-semibold max-sm:order-last max-sm:basis-full sm:flex-1">
          <TextLink href={`/incidents/${id}`} className="wrap-anywhere">
            {title}
          </TextLink>
        </h3>
        {isPractice && <PracticeBadge />}
        <StatusBadge status={status} />
      </div>
      {latestUpdate ? (
        <>
          <UpdateBody text={latestUpdate.body} />
          <p className="text-[13px] text-muted-foreground">
            Latest update · <Timestamp value={latestUpdate.createdAt} />
          </p>
        </>
      ) : (
        <p className="text-muted-foreground">No status update yet</p>
      )}
    </article>
  );
}
