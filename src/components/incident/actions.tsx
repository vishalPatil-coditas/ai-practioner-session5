"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { RESOLVED_MESSAGE } from "@/components/conflict/versioned-save";
import { VersionedSelect } from "@/components/conflict/versioned-select";
import { draftKey, useDraft } from "@/components/drafts/use-draft";
import { MemberPicker } from "@/components/member-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type ActionStatus, type ActionView, STATUS_LABELS } from "@/lib/current-picture";
import { type PersonRef, personLabel } from "@/lib/incidents";
import { cn } from "@/lib/utils";
import { EntryForm } from "./entry-form";
import { useLostSelect } from "./use-lost-select";

type Props = {
  incidentId: string;
  userId: string;
  /** Oldest first. */
  actions: ActionView[];
  /** Who can own an action. Null shows the actions without controls. */
  members: PersonRef[] | null;
  resolved: boolean;
  revision: number;
};

const STATUS_OPTIONS = (Object.keys(STATUS_LABELS) as ActionStatus[]).map((value) => ({
  value,
  label: STATUS_LABELS[value],
}));

export function IncidentActions(props: Props) {
  const { incidentId, userId, actions, members, resolved, revision } = props;
  const url = `/api/incidents/${incidentId}/actions`;
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [showDone, setShowDone] = useState(false);
  const textKey = draftKey(userId, incidentId, "action");
  // Unsaved text brings its own message.
  const { draft: text } = useDraft(textKey);
  // Kept here because a resolved incident takes the drop-downs, and what they said, away.
  const { lost, refused, setRefused, ...watchSelects } = useLostSelect(resolved);
  // The action whose row has focus, which must not be hidden from under the user.
  const [held, setHeld] = useState<string | null>(null);
  const toggleRef = useRef<HTMLButtonElement>(null);
  // The action the user has just marked done, which is about to be folded away.
  const folding = useRef<string>(null);
  const open = actions.filter((action) => action.status !== "done");
  const done = actions.filter((action) => action.status === "done");

  useLayoutEffect(() => {
    const id = folding.current;
    if (!done.some((action) => action.id === id)) return;
    folding.current = null;
    const focused = document.activeElement;
    const onThatRow = focused === document.body || focused?.closest(`[data-action="${id}"]`);
    if (onThatRow && !showDone) toggleRef.current?.focus();
  });

  async function changeStatus(id: string, status: ActionStatus, version: number) {
    if (status === "done") folding.current = id;
    const result = await apiFetch(`${url}/${id}`, jsonBody("PATCH", { status, version }));
    if (!result.ok) {
      folding.current = null;
      if (result.code === "incident_resolved") setRefused(true);
    }
    return result;
  }

  function item(action: ActionView) {
    const { id, description, owner, status, version } = action;
    return (
      <li
        key={id}
        data-action={id}
        onFocus={() => setHeld(id)}
        onBlur={({ currentTarget, relatedTarget }) => {
          // Focus is still inside when it moves within the row, or only the window loses it.
          if (currentTarget.contains(relatedTarget)) return;
          if (!currentTarget.contains(document.activeElement)) setHeld(null);
        }}
        className={cn(
          "grid grid-cols-1 gap-2 border-t border-border py-3 first:border-0",
          // Stays in sight while it has focus, or something to ask or report.
          status === "done" && !showDone && held !== id && "hidden has-[button,[role=alert]]:grid",
        )}
      >
        <div>
          <p className="wrap-anywhere whitespace-pre-wrap">{description}</p>
          <p className="text-[13px] wrap-anywhere text-muted-foreground">
            Owner: {personLabel(owner)}
          </p>
        </div>
        {members ? (
          <div className="sm:[&_select]:w-48">
            <VersionedSelect<ActionStatus>
              label={`Status of: ${description}`}
              hideLabel
              options={STATUS_OPTIONS}
              current={{ value: status, version }}
              revision={revision}
              send={(chosen, seen) => changeStatus(id, chosen, seen)}
            />
          </div>
        ) : (
          <p>Status: {STATUS_LABELS[status]}</p>
        )}
      </li>
    );
  }

  // One list, so that an action keeps its drop-down, and any conflict, when it changes group.
  const rows = open.map(item);
  if (done.length > 0) {
    rows.push(
      <li key="done" className="border-t border-border py-2 first:border-0">
        <Button ref={toggleRef} aria-expanded={showDone} onClick={() => setShowDone(!showDone)}>
          {done.length} done
        </Button>
      </li>,
      ...done.map(item),
    );
  }

  return (
    <section
      id="s-actions"
      tabIndex={-1}
      aria-labelledby="actions-title"
      {...watchSelects}
      className="grid scroll-mt-28 grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="actions-title" className="text-lg font-semibold">
        Actions
      </h2>
      {(refused || (lost && !text)) && resolved && (
        <Alert variant="warning">{RESOLVED_MESSAGE}</Alert>
      )}
      {rows.length > 0 ? (
        <ul>{rows}</ul>
      ) : (
        <p className="text-muted-foreground">
          {members ? "No actions yet. Add one and give it an owner." : "None recorded"}
        </p>
      )}
      <EntryForm
        draftKey={textKey}
        label="New action"
        submitLabel="Add action"
        textField="description"
        canEdit={members !== null}
        resolved={resolved}
        send={(description) => apiFetch(url, jsonBody("POST", { description, ownerId }))}
        onSaved={() => setOwnerId(null)}
      >
        {(errors) => (
          <MemberPicker
            label="Owner"
            members={members!}
            value={ownerId}
            placeholder="Choose an owner"
            onChange={setOwnerId}
            error={errors.ownerId}
          />
        )}
      </EntryForm>
    </section>
  );
}
