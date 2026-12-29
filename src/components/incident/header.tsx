import type { ReactNode } from "react";
import { PracticeBadge, SeverityBadge, StatusBadge } from "@/components/badges";
import { FreshnessIndicator } from "@/components/live/freshness-indicator";
import { TextLink } from "@/components/text-link";
import { Duration, Timestamp } from "@/components/timestamp";
import type { IncidentView } from "@/lib/incidents";

type Props = {
  incident: IncidentView;
  /** True from the first resolve on, also while the incident is reopened. */
  hasPostmortem: boolean;
  /** What can be done to the incident as a whole. */
  children?: ReactNode;
};

export function IncidentHeader({ incident, hasPostmortem, children }: Props) {
  const { id, title, severity, status, isPractice, declaredAt, resolvedAt } = incident;
  return (
    <header className="grid gap-2 rounded-lg border border-border bg-card p-4">
      <div className="flex flex-wrap items-center gap-2">
        <SeverityBadge severity={severity} />
        <StatusBadge status={status} />
        {isPractice && <PracticeBadge />}
        {children}
      </div>
      <h1 className="text-2xl font-semibold wrap-anywhere">{title}</h1>
      <p className="text-muted-foreground">
        Declared <Timestamp value={declaredAt} /> · Duration{" "}
        <Duration from={declaredAt} to={resolvedAt} />
      </p>
      {hasPostmortem && (
        <TextLink href={`/incidents/${id}/postmortem`}>View the postmortem</TextLink>
      )}
      <FreshnessIndicator />
    </header>
  );
}
