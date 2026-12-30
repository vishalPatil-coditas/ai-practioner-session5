import { Badge } from "@/components/badges";
import { FOLLOW_UP_STATE_LABELS, type FollowUpState } from "@/lib/follow-ups";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** A `YYYY-MM-DD` day, such as "8 Jan 2027". */
export function formatDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return `${date} ${MONTHS[month! - 1]} ${year}`;
}

const STATE_STYLES: Record<FollowUpState, string> = {
  open: "border border-input",
  overdue: "bg-warning text-warning-foreground",
  done: "border border-success text-success",
};

export function FollowUpStatusBadge({
  state,
  completedOn,
}: {
  state: FollowUpState;
  completedOn: string | null;
}) {
  return (
    <Badge className={STATE_STYLES[state]}>
      {FOLLOW_UP_STATE_LABELS[state]}
      {completedOn && ` ${formatDay(completedOn)}`}
    </Badge>
  );
}
