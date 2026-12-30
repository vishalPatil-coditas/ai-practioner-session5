"use client";

import { useRef, useState } from "react";
import { useAnnounce } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { ConflictChoice } from "@/components/conflict/conflict-choice";
import { SaveError } from "@/components/conflict/save-error";
import { useVersionedSave } from "@/components/conflict/use-versioned-save";
import { isSaved, RESOLVED_MESSAGE } from "@/components/conflict/versioned-save";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { SelectField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type Severity, SEVERITY_MEANINGS } from "@/lib/incidents";

type Props = {
  severity: Severity;
  version: number;
  send(severity: Severity, version: number): Promise<ApiResult<unknown>>;
  revision: number;
  onOpenChange(open: boolean): void;
};

/** The button and its dialog, then whatever the last save needs from the user on its own row. */
export function SeverityDialog(props: Props) {
  const { severity, version, send, revision, onOpenChange } = props;
  const announce = useAnnounce();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [choice, setChoice] = useState(severity);
  const versioned = useVersionedSave<Severity>({
    current: { value: severity, version },
    revision,
    async send(value, sentVersion) {
      const result = await send(value, sentVersion);
      if (isSaved(result, value)) announce("Saved");
      return result;
    },
  });
  const { state, latest } = versioned;

  /** The button pressed is about to go, so focus moves back to the dialog's. */
  function thenFocus(action: () => unknown) {
    void action();
    triggerRef.current?.focus();
  }

  return (
    <>
      <ConfirmDialog
        trigger={
          <Button ref={triggerRef} busy={state.kind === "saving"}>
            Change severity
          </Button>
        }
        title="Change severity"
        description="SEV1 and SEV2 need a status update every 30 minutes."
        confirmLabel="Confirm"
        onOpen={() => {
          setChoice(latest.value);
          versioned.begin();
          onOpenChange(true);
        }}
        onClose={() => onOpenChange(false)}
        // Closes at once. A conflict or failure is shown under the button.
        onConfirm={async () => void versioned.save(choice)}
      >
        <SelectField
          label="New severity"
          value={choice}
          onChange={(event) => setChoice(event.target.value as Severity)}
        >
          {Object.entries(SEVERITY_MEANINGS).map(([level, meaning]) => (
            <option key={level} value={level}>
              {level}: {meaning}
            </option>
          ))}
        </SelectField>
      </ConfirmDialog>
      {state.kind !== "idle" && state.kind !== "saving" && state.kind !== "saved" && (
        <div className="w-full">
          {state.kind === "conflict" && (
            <ConflictChoice
              theirs={state.theirs.value}
              mine={state.mine}
              onUseMine={() => thenFocus(versioned.useMine)}
              onKeepTheirs={() => thenFocus(versioned.keepTheirs)}
            />
          )}
          {state.kind === "error" && (
            <SaveError
              mine={state.mine}
              message={state.message}
              onRetry={state.retryable ? () => thenFocus(versioned.retry) : undefined}
            />
          )}
          {state.kind === "resolved" && <Alert variant="warning">{RESOLVED_MESSAGE}</Alert>}
        </div>
      )}
    </>
  );
}
