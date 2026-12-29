import type { FollowUpView } from "@/lib/follow-ups";
import { type PersonRef, personLabel } from "@/lib/incidents";
import { withCompletionDay } from "@/server/followups/completion-day";
import { AddFollowUp } from "./add-follow-up";
import { FollowUpStatusBadge, formatDay } from "./follow-up-status";
import { MarkDone } from "./mark-done";

type Props = {
  incidentId: string;
  userId: string;
  /** In the order of the postmortem read, which is the order shown. */
  followUps: FollowUpView[];
  /** Who can own one, for members whether or not the incident is resolved. Null for viewers. */
  members: PersonRef[] | null;
};

/** The follow-ups of a postmortem. A server component, so render it from the page. */
export function FollowUpsBlock({ incidentId, userId, followUps, members }: Props) {
  return (
    <section
      aria-labelledby="follow-ups-title"
      className="grid grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="follow-ups-title" className="text-lg font-semibold">
        Follow-ups
      </h2>
      {followUps.length > 0 ? (
        <ul>
          {withCompletionDay(followUps).map((followUp) => (
            <li
              key={followUp.id}
              className="flex flex-wrap items-center gap-2 border-t border-border py-3 first:border-0"
            >
              <div className="min-w-0 grow basis-full sm:basis-60">
                <p className="wrap-anywhere whitespace-pre-wrap">{followUp.description}</p>
                <p className="wrap-anywhere text-[13px] text-muted-foreground">
                  Owner: {personLabel(followUp.owner)} · Due {formatDay(followUp.dueDate)}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <FollowUpStatusBadge state={followUp.state} completedOn={followUp.completedOn} />
                {members && <MarkDone incidentId={incidentId} followUp={followUp} />}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">{members ? "No follow-ups yet" : "None recorded"}</p>
      )}
      <AddFollowUp incidentId={incidentId} userId={userId} members={members} />
    </section>
  );
}
