"use client";

import { useEffect } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { RESOLVED_MESSAGE } from "@/components/conflict/versioned-save";
import { VersionedSelect } from "@/components/conflict/versioned-select";
import { draftKey, readDraft, useDraft } from "@/components/drafts/use-draft";
import { SelectField } from "@/components/form-field";
import { Timestamp } from "@/components/timestamp";
import { Alert } from "@/components/ui/alert";
import { type AttemptOutcome, type AttemptView, OUTCOME_LABELS } from "@/lib/current-picture";
import { EntryForm } from "./entry-form";
import { useLostSelect } from "./use-lost-select";

type Props = {
  incidentId: string;
  userId: string;
  /** Oldest first. */
  attempts: AttemptView[];
  canEdit: boolean;
  resolved: boolean;
  revision: number;
};

const OUTCOME_OPTIONS = (Object.keys(OUTCOME_LABELS) as AttemptOutcome[]).map((value) => ({
  value,
  label: OUTCOME_LABELS[value],
}));

export function IncidentAttempts(props: Props) {
  const { incidentId, userId, attempts, canEdit, resolved, revision } = props;
  const url = `/api/incidents/${incidentId}/attempts`;
  const textKey = draftKey(userId, incidentId, "attempt");
  const { draft: text } = useDraft(textKey);
  // A draft like the text, so that signing in again does not turn the choice back into Unknown.
  const {
    draft: chosenOutcome,
    setDraft: keepOutcome,
    clear: clearOutcome,
  } = useDraft(draftKey(userId, incidentId, "attempt-outcome"));
  const outcome = (chosenOutcome?.text ?? "unknown") as AttemptOutcome;
  // Kept here because a resolved incident takes the drop-downs, and what they said, away.
  const { lost, refused, setRefused, ...watchSelects } = useLostSelect(resolved);

  // Without the form or unsaved text there is nothing on screen to show or discard the choice.
  useEffect(() => {
    if (!canEdit && !readDraft(textKey)) clearOutcome();
  }, [canEdit, text, textKey, clearOutcome]);

  async function changeOutcome(id: string, chosen: AttemptOutcome, version: number) {
    const body = jsonBody("PATCH", { outcome: chosen, version });
    const result = await apiFetch(`${url}/${id}`, body);
    if (!result.ok && result.code === "incident_resolved") setRefused(true);
    return result;
  }

  return (
    <section
      id="s-attempts"
      tabIndex={-1}
      aria-labelledby="attempts-title"
      {...watchSelects}
      className="grid scroll-mt-20 grid-cols-1 gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="attempts-title" className="text-lg font-semibold">
        Attempted fixes
      </h2>
      {(refused || (lost && !text)) && resolved && (
        <Alert variant="warning">{RESOLVED_MESSAGE}</Alert>
      )}
      {attempts.length > 0 ? (
        <ul>
          {attempts.map(({ id, description, author, createdAt, version, ...attempt }) => (
            <li
              key={id}
              className="grid grid-cols-1 gap-2 border-t border-border py-3 first:border-0"
            >
              <div>
                <p className="wrap-anywhere whitespace-pre-wrap">{description}</p>
                <p className="text-[13px] wrap-anywhere text-muted-foreground">
                  {author.name} · <Timestamp value={createdAt} />
                </p>
              </div>
              {canEdit ? (
                <div className="sm:[&_select]:w-48">
                  <VersionedSelect<AttemptOutcome>
                    label={`Outcome of: ${description}`}
                    hideLabel
                    options={OUTCOME_OPTIONS}
                    current={{ value: attempt.outcome, version }}
                    revision={revision}
                    send={(chosen, seen) => changeOutcome(id, chosen, seen)}
                  />
                </div>
              ) : (
                <p>Outcome: {OUTCOME_LABELS[attempt.outcome]}</p>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-muted-foreground">
          {canEdit ? "Nothing tried yet. Record the first attempt." : "None recorded"}
        </p>
      )}
      <EntryForm
        draftKey={textKey}
        label="What was tried"
        submitLabel="Add fix"
        textField="description"
        canEdit={canEdit}
        resolved={resolved}
        send={(description) => apiFetch(url, jsonBody("POST", { description, outcome }))}
        onSaved={clearOutcome}
      >
        {(errors) => (
          <SelectField
            label="Outcome"
            value={outcome}
            // The preset is not kept: it would warn about unsaved work where there is none.
            onChange={({ target }) => keepOutcome(target.value === "unknown" ? "" : target.value)}
            error={errors.outcome}
          >
            {OUTCOME_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </SelectField>
        )}
      </EntryForm>
    </section>
  );
}
