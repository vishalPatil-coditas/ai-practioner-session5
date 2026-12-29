"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody } from "@/components/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SelectField } from "@/components/form-field";
import { Button } from "@/components/ui/button";
import { type Severity, SEVERITY_MEANINGS } from "@/lib/incidents";

type Props = { incidentId: string; severity: Severity; version: number };

export function SeverityDialog({ incidentId, severity, version }: Props) {
  const router = useRouter();
  const announce = useAnnounce();
  // The version is the one on screen when the dialog opened.
  const [choice, setChoice] = useState({ severity, version });

  async function confirm(): Promise<string | void> {
    const result = await apiFetch(`/api/incidents/${incidentId}`, jsonBody("PATCH", choice));
    if (result.ok) {
      announce("Saved");
      router.refresh();
      return;
    }
    if (result.status !== 409) return result.message;

    router.refresh();
    if (!result.current) return result.message;
    // Confirming again now replaces the newer value, knowingly.
    setChoice({ ...choice, version: result.current.version });
    return `Someone else changed this. It is now ${String(result.current.value)}.`;
  }

  return (
    <ConfirmDialog
      trigger={<Button>Change severity</Button>}
      title="Change severity"
      description="SEV1 and SEV2 need a status update every 30 minutes."
      confirmLabel="Confirm"
      onOpen={() => setChoice({ severity, version })}
      onConfirm={confirm}
    >
      <SelectField
        label="New severity"
        value={choice.severity}
        onChange={(event) => setChoice({ ...choice, severity: event.target.value as Severity })}
      >
        {Object.entries(SEVERITY_MEANINGS).map(([level, meaning]) => (
          <option key={level} value={level}>
            {level}: {meaning}
          </option>
        ))}
      </SelectField>
    </ConfirmDialog>
  );
}
