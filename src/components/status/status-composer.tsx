"use client";

import { useEffect, useRef } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { draftKey } from "@/components/drafts/use-draft";
import { EntryForm } from "@/components/incident/entry-form";

/** The fragment the overdue banner points at. */
const ANCHOR = "post-update";

type Props = {
  incidentId: string;
  userId: string;
  canEdit: boolean;
  resolved: boolean;
  isPractice: boolean;
};

export function StatusComposer({ incidentId, userId, canEdit, resolved, isPractice }: Props) {
  const ref = useRef<HTMLDivElement>(null);

  // The banner leaves the jump to the page, both on arriving and when already here.
  useEffect(() => {
    function jump() {
      if (window.location.hash !== `#${ANCHOR}`) return;
      const box = ref.current?.querySelector("textarea");
      if (!box) return;
      ref.current?.scrollIntoView();
      box.focus({ preventScroll: true });
    }
    jump();
    window.addEventListener("hashchange", jump);
    return () => window.removeEventListener("hashchange", jump);
  }, []);

  return (
    // The margin leaves the block's heading, not just the box, clear of the sticky bar.
    <div ref={ref} id={ANCHOR} className="scroll-mt-32 empty:hidden">
      <EntryForm
        draftKey={draftKey(userId, incidentId, "status-update")}
        label="New update"
        submitLabel={isPractice ? "Post (no email: practice)" : "Post and email subscribers"}
        submitVariant="primary"
        textField="body"
        canEdit={canEdit}
        resolved={resolved}
        send={(body) =>
          apiFetch(`/api/incidents/${incidentId}/status-updates`, jsonBody("POST", { body }))
        }
      />
    </div>
  );
}
