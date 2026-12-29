"use client";

import { type FormEvent, useEffect, useId, useRef, useState } from "react";
import { useAnnounce } from "@/components/announcer";
import type { ApiResult } from "@/components/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { readDraft, useDraft } from "@/components/drafts/use-draft";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { controlClass } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useVersionedSave, type Versioned } from "./use-versioned-save";
import { isSaved, RESOLVED_MESSAGE } from "./versioned-save";

type Props = {
  label: string;
  draftKey: string;
  current: Versioned<string>;
  canEdit: boolean;
  send(value: string, version: number): Promise<ApiResult<unknown>>;
};

// Unlike break-words, wrap-anywhere also lets a grid item shrink around a long link.
const textClass = "wrap-anywhere whitespace-pre-wrap";

/** A block of text edited in place. What the user typed stays until it is saved or discarded. */
export function EditableField({ label, draftKey, current, canEdit, send }: Props) {
  const id = useId();
  const announce = useAnnounce();
  const { draft, setDraft, clear } = useDraft(draftKey);
  // What was on screen when Edit was pressed. Null after a reload, when the draft has the version.
  const [opened, setOpened] = useState<Versioned<string> | null>(null);
  const [rejected, setRejected] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const editRef = useRef<HTMLButtonElement>(null);
  // Where focus goes once the user's own action has opened or closed the editor.
  const focusNext = useRef<"editor" | "button">(null);

  const versioned = useVersionedSave<string>({
    current,
    async send(value, version) {
      const result = await send(value, version);
      const invalid = !result.ok && result.status === 422;
      setRejected(invalid);
      if (invalid) textareaRef.current?.focus();
      if (isSaved(result, value)) {
        // Kept if it has changed since it was sent, as after leaving the page and coming back.
        if (readDraft(draftKey)?.text.trim() === value) clear();
        setOpened(null);
        focusNext.current = "button";
        announce("Saved");
      }
      return result;
    },
  });
  const { state, latest, keepTheirs } = versioned;
  const resolved = state.kind === "resolved";
  const readOnly = !canEdit || resolved;
  const editing = !readOnly && (opened !== null || draft !== null);
  const text = draft?.text ?? opened?.value ?? latest.value;
  const saving = state.kind === "saving";
  const untouched = state.kind === "idle" || state.kind === "saved";

  // A reopened incident can be edited again.
  useEffect(() => {
    if (canEdit) keepTheirs();
  }, [canEdit, keepTheirs]);

  useEffect(() => {
    const target = focusNext.current;
    focusNext.current = null;
    if (target === "editor") textareaRef.current?.focus();
    else if (target === "button" && document.activeElement === document.body) {
      editRef.current?.focus();
    }
  }, [editing]);

  function open() {
    focusNext.current = "editor";
    setOpened(latest);
    versioned.begin(latest.version);
  }

  function close() {
    clear();
    setOpened(null);
    keepTheirs();
    focusNext.current = "button";
  }

  function change(value: string) {
    // Typed back to where it began: nothing to lose. Not during a conflict or failure.
    if (untouched && value === opened?.value) clear();
    else setDraft(value, draft?.baseVersion ?? opened?.version ?? latest.version);
  }

  function save(event: FormEvent) {
    event.preventDefault();
    if (saving) return;
    if (untouched && !draft) return close();
    versioned.begin(draft?.baseVersion ?? opened?.version);
    void versioned.save(text.trim());
  }

  const discard = (trigger: string, title: string) => (
    <ConfirmDialog
      trigger={<Button busy={saving}>{trigger}</Button>}
      title={title}
      description="The text you typed will be lost."
      confirmLabel="Discard"
      destructive
      onConfirm={async () => close()}
    />
  );

  const failure = resolved ? RESOLVED_MESSAGE : state.kind === "error" ? state.message : null;
  const value = latest.value ? (
    <p className={textClass}>{latest.value}</p>
  ) : (
    <p className="text-muted-foreground">No {label.toLowerCase()} recorded yet.</p>
  );

  return (
    <section aria-labelledby={`${id}-label`} className="grid gap-2">
      <h2 id={`${id}-label`} className="text-lg font-semibold">
        {label}
      </h2>

      {readOnly && (
        <>
          {value}
          {failure && <Alert>{failure}</Alert>}
          {draft && (
            <div className="grid justify-items-start gap-2 rounded-lg bg-muted p-3">
              <p className="font-semibold">Your unsaved text</p>
              <p className={textClass}>{draft.text}</p>
              {discard("Discard", "Discard your unsaved text?")}
            </div>
          )}
        </>
      )}

      {!readOnly && !editing && (
        <>
          {value}
          <Button
            ref={editRef}
            className="justify-self-start"
            aria-label={`Edit ${label.toLowerCase()}`}
            onClick={open}
          >
            Edit
          </Button>
        </>
      )}

      {editing && (
        <form method="post" noValidate onSubmit={save} className="grid gap-2">
          {state.kind === "conflict" && (
            <Alert variant="warning">
              <p className="font-semibold">Someone else changed this. The newer text is:</p>
              <p className={textClass}>{state.theirs.value || "(empty)"}</p>
            </Alert>
          )}
          <textarea
            ref={textareaRef}
            className={cn(controlClass, "min-h-24")}
            rows={4}
            value={text}
            readOnly={saving}
            aria-labelledby={`${id}-label`}
            aria-invalid={(rejected && state.kind === "error") || undefined}
            aria-describedby={[`${id}-hint`, failure && `${id}-error`].filter(Boolean).join(" ")}
            onChange={(event) => change(event.target.value)}
          />
          <p id={`${id}-hint`} className="text-[13px] text-muted-foreground">
            Do not paste passwords, keys or customer data.
          </p>
          {failure && (
            <div id={`${id}-error`}>
              <Alert>{failure}</Alert>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Button type="submit" variant="primary" busy={saving}>
              {state.kind === "conflict"
                ? "Save mine"
                : state.kind === "error" && state.retryable
                  ? "Retry"
                  : "Save"}
            </Button>
            {state.kind === "conflict" ? (
              discard("Discard mine", "Discard your text?")
            ) : draft && draft.text !== latest.value ? (
              discard("Cancel", "Discard your changes?")
            ) : (
              <Button busy={saving} onClick={close}>
                Cancel
              </Button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}
