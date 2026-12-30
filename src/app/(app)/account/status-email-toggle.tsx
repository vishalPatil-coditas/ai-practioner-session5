"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody } from "@/components/api-client";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useReady } from "@/components/use-ready";

/** Saves on change. */
export function StatusEmailToggle({ initial }: { initial: boolean }) {
  const [saved, setSaved] = useState(initial);
  const [sending, setSending] = useState<boolean | null>(null);
  const [failure, setFailure] = useState<{ value: boolean; message: string } | null>(null);
  const announce = useAnnounce();
  const router = useRouter();
  const ready = useReady();

  async function save(value: boolean) {
    if (sending !== null) return;
    setSending(value);
    setFailure(null);
    const result = await apiFetch<{ statusEmails: boolean }>(
      "/api/me/preferences",
      jsonBody("PATCH", { statusEmails: value }),
    );
    setSending(null);
    if (!result.ok) return setFailure({ value, message: result.message });
    setSaved(result.data.statusEmails);
    announce("Saved");
    // So that coming back to this page does not show the old value.
    router.refresh();
  }

  return (
    <div className="grid gap-2">
      <label className="flex min-h-10 items-center gap-2">
        <input
          type="checkbox"
          className="size-5 accent-primary"
          checked={sending ?? saved}
          disabled={!ready}
          aria-busy={sending !== null}
          onChange={(event) => void save(event.target.checked)}
        />
        Email me status updates
      </label>
      {sending !== null && <p className="text-[13px] text-muted-foreground">Saving…</p>}
      {failure && (
        <>
          <Alert>{failure.message}</Alert>
          <Button className="justify-self-start" onClick={() => void save(failure.value)}>
            Retry
          </Button>
        </>
      )}
    </div>
  );
}
