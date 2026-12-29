"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody } from "@/components/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import type { FollowUpView } from "@/lib/follow-ups";

const ALREADY_DONE = "This follow-up was already done.";

/** The action of a follow-up's row. Stays in place once done, to say what happened. */
export function MarkDone({ incidentId, followUp }: { incidentId: string; followUp: FollowUpView }) {
  const { id, description, state, version } = followUp;
  const router = useRouter();
  const announce = useAnnounce();
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<"marked" | "already">();
  const [failure, setFailure] = useState<{ message: string; retryable: boolean }>();
  const [focused, setFocused] = useState(false);
  const messageRef = useRef<HTMLParagraphElement>(null);
  // Only someone who used the keyboard is taken to where the row has moved.
  const follow = useRef(false);
  const done = state === "done";
  // Done by someone else while the button had focus, which needs somewhere to go.
  const taken = done && !outcome && !busy && focused;
  const message = outcome === "already" || taken ? ALREADY_DONE : done && outcome && "Marked done";

  // The button that had focus is gone, and the row may have moved down the list.
  useEffect(() => {
    if (message && document.activeElement === document.body) {
      messageRef.current?.focus({ preventScroll: !follow.current });
    }
  }, [message, done]);

  async function markDone() {
    setBusy(true);
    setFailure(undefined);
    const result = await apiFetch(
      `/api/incidents/${incidentId}/postmortem/follow-ups/${id}`,
      jsonBody("PATCH", { done: true, version }),
    );
    if (!result.ok && result.code !== "conflict") {
      setBusy(false);
      setFailure({
        message: result.message,
        retryable: result.status === 0 || result.status >= 500,
      });
      return;
    }
    // Stays busy: the refreshed row takes the button away, and done is final.
    setOutcome(result.ok ? "marked" : "already");
    announce(result.ok ? "Follow-up marked done" : ALREADY_DONE);
    router.refresh();
  }

  if (message) {
    return (
      <p ref={messageRef} tabIndex={-1} className="text-[13px] text-muted-foreground">
        {message}
      </p>
    );
  }
  if (done) return null;

  const label = failure?.retryable ? "Retry" : "Mark done";
  return (
    <div className="grid justify-items-start gap-2">
      <Button
        className="whitespace-nowrap"
        busy={busy}
        aria-label={`${label}: ${description}`}
        onClick={(event) => {
          // A click from the keyboard counts no presses.
          follow.current = event.detail === 0;
          void markDone();
        }}
        onFocus={() => setFocused(true)}
        onBlur={({ currentTarget }) => {
          // Still the focused element when only the window loses focus.
          if (document.activeElement !== currentTarget) setFocused(false);
        }}
      >
        {label}
      </Button>
      {failure && <Alert>{failure.message}</Alert>}
    </div>
  );
}
