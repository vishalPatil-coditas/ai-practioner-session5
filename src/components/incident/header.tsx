import { PracticeBadge, SeverityBadge, StatusBadge } from "@/components/badges";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { Duration, Timestamp } from "@/components/timestamp";
import type { IncidentView } from "@/lib/incidents";

export function IncidentHeader({ incident }: { incident: IncidentView }) {
  const { title, severity, status, isPractice, declaredAt, resolvedAt } = incident;
  return (
    <header className="grid gap-2 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={severity} />
        <StatusBadge status={status} />
        {isPractice && <PracticeBadge />}
      </div>
      <h1 className="text-2xl font-semibold wrap-anywhere">{title}</h1>
      <p className="text-muted-foreground">
        Declared <Timestamp value={declaredAt} /> · Duration{" "}
        <Duration from={declaredAt} to={resolvedAt} />
      </p>
      <FreshnessIndicator />
    </header>
  );
}
