"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useAnnounce } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { UNSAVED_RESOLVED_MESSAGE } from "@/components/conflict/versioned-save";
import { readDraft, useDraft } from "@/components/drafts/use-draft";
import { FreeTextArea } from "@/components/free-text-area";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { UnsavedText } from "@/components/unsaved-text";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import { useReady } from "@/components/use-ready";

type Props = {
  draftKey: string;
  label: string;
  submitLabel: string;
  submitVariant?: "primary";
  /** What the server calls the text in its field errors. */
  textField: string;
  /** False takes the form away. Text not yet added stays on screen. */
  canEdit: boolean;
  resolved: boolean;
  send(text: string): Promise<ApiResult<unknown>>;
  /** For resetting the other fields. */
  onSaved?: () => void;
  /** The other fields, given the server's field errors. */
  children?: (errors: Record<string, string>) => ReactNode;
};

/** A form that adds one entry of free text to an incident, keeping the text until it is added. */
export function EntryForm(props: Props) {
  const { draft, clear } = useDraft(props.draftKey);
  if (props.canEdit) return <OpenForm {...props} />;
  if (!draft) return null;
  return (
    <div className="grid gap-2">
      {props.resolved && <Alert>{UNSAVED_RESOLVED_MESSAGE}</Alert>}
      <UnsavedText text={draft.text} onDiscard={clear} />
    </div>
  );
}

const NO_ERRORS: Record<string, string> = {};

type Failure = ApiResult<unknown> & { ok: false };

function OpenForm(props: Props) {
  const { draftKey, label, submitLabel, submitVariant, textField, send, onSaved, children } = props;
  const router = useRouter();
  const ready = useReady();
  const announce = useAnnounce();
  const { draft, setDraft, clear } = useDraft(draftKey);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<Failure | null>(null);
  const errors = failure?.fields ?? NO_ERRORS;
  const formRef = useFocusInvalid(errors);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const retryable = failure && (failure.status === 0 || failure.status >= 500);

  // Keeps what was typed before the page's script was ready.
  useEffect(() => {
    const typed = textareaRef.current?.value;
    if (typed) setDraft(typed);
  }, [setDraft]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const text = draft?.text ?? "";
    setBusy(true);
    setFailure(null);
    const result = await send(text);
    setBusy(false);

    if (result.ok) {
      // Kept if it has changed since it was sent, as after leaving the page and coming back.
      if (readDraft(draftKey)?.text === text) {
        clear();
        onSaved?.();
      }
      announce("Saved");
      router.refresh();
    } else {
      setFailure(result);
      if (result.code === "incident_resolved") router.refresh();
    }
  }

  return (
    <form ref={formRef} method="post" noValidate onSubmit={submit} className="grid gap-2">
      <FreeTextArea
        ref={textareaRef}
        label={label}
        value={draft?.text ?? ""}
        readOnly={busy}
        error={errors[textField]}
        onChange={(event) => setDraft(event.target.value)}
      />
      {children?.(errors)}
      {failure && !failure.fields && (
        <Alert>
          {failure.code === "incident_resolved" ? UNSAVED_RESOLVED_MESSAGE : failure.message}
        </Alert>
      )}
      <Button
        type="submit"
        variant={submitVariant}
        disabled={!ready}
        busy={busy}
        className="justify-self-start"
      >
        {retryable ? "Retry" : submitLabel}
      </Button>
    </form>
  );
}
