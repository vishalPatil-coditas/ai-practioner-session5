import type { ReactNode } from "react";
import type { IncidentSummary, Severity } from "@/lib/incidents";
import { cn } from "@/lib/utils";

const SEVERITY_STYLES: Record<Severity, string> = {
  SEV1: "bg-sev1 text-sev1-foreground",
  SEV2: "bg-sev2 text-sev2-foreground",
  SEV3: "bg-sev3 text-sev3-foreground",
};

export function Badge({ className, children }: { className: string; children: ReactNode }) {
  return (
    <span
      className={cn(
        "inline-flex w-fit items-center rounded-full px-2 py-0.5 text-[13px] font-semibold whitespace-nowrap",
        className,
      )}
    >
      {children}
    </span>
  );
}

export function SeverityBadge({ severity }: { severity: Severity }) {
  return <Badge className={SEVERITY_STYLES[severity]}>{severity}</Badge>;
}

export function StatusBadge({ status }: { status: IncidentSummary["status"] }) {
  return status === "open" ? (
    <Badge className="border border-input">Open</Badge>
  ) : (
    <Badge className="border border-success text-success">Resolved</Badge>
  );
}

export function PracticeBadge() {
  return <Badge className="bg-practice text-practice-foreground">Practice</Badge>;
}
