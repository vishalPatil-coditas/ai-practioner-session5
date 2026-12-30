"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody } from "@/components/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { IncidentSummary } from "@/lib/incidents";

const ACTIONS = {
  resolve: {
    from: "open",
    label: "Resolve",
    title: "Resolve incident?",
    description: "The time is recorded and a postmortem draft is created.",
    refusal: "incident_resolved",
    tooLate: "This incident was already resolved.",
  },
  reopen: {
    from: "resolved",
    label: "Reopen",
    title: "Reopen incident?",
    description: "The incident becomes open again. Its record is kept.",
    refusal: "incident_open",
    tooLate: "This incident was already reopened.",
  },
} as const;

type Action = keyof typeof ACTIONS;

type Props = { incidentId: string; status: IncidentSummary["status"] };

/** Resolve or Reopen, whichever applies, each asked about first. */
export function ResolveButton({ incidentId, status }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  // An open dialog keeps its question when a live update changes the status behind it.
  const [asked, setAsked] = useState<Action | null>(null);
  const [refused, setRefused] = useState<Action | null>(null);
  const [leaving, startLeaving] = useTransition();
  const [seenStatus, setSeenStatus] = useState(status);
  if (status !== seenStatus) {
    setSeenStatus(status);
    // Over once the incident is back as it was: a later change is not one this user tried to make.
    if (refused && status === ACTIONS[refused].from) setRefused(null);
  }
  const current = asked ?? (status === "open" ? "resolve" : "reopen");
  const { label, title, description, refusal } = ACTIONS[current];

  async function confirm() {
    const url = `/api/incidents/${incidentId}/${current}`;
    const result = await apiFetch(url, jsonBody("POST"));
    if (!result.ok) {
      if (result.code !== refusal) return result.message;
      setRefused(current);
      router.refresh();
    } else if (current === "resolve") {
      // The postmortem takes a moment to arrive: the button stays busy until it does.
      startLeaving(() => router.push(`/incidents/${incidentId}/postmortem`));
    } else {
      announce("Saved");
      router.refresh();
    }
  }

  return (
    <>
      <ConfirmDialog
        trigger={<Button busy={leaving}>{label}</Button>}
        title={title}
        description={description}
        confirmLabel={label}
        onOpen={() => {
          setAsked(current);
          setRefused(null);
        }}
        onClose={() => setAsked(null)}
        onConfirm={confirm}
      />
      {/* Said once the refreshed page shows what the other person did. */}
      {refused && status !== ACTIONS[refused].from && (
        <div className="w-full">
          <Alert variant="warning">{ACTIONS[refused].tooLate}</Alert>
        </div>
      )}
    </>
  );
}
