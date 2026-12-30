"use client";

import { useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { draftKey } from "@/components/drafts/use-draft";
import { FormField } from "@/components/form-field";
import { EntryForm } from "@/components/incident/entry-form";
import { MemberPicker } from "@/components/member-picker";
import type { PersonRef } from "@/lib/incidents";

type Props = {
  incidentId: string;
  userId: string;
  /** Null takes the form away. Text not yet added stays on screen. */
  members: PersonRef[] | null;
};

export function AddFollowUp({ incidentId, userId, members }: Props) {
  const [ownerId, setOwnerId] = useState<string | null>(null);
  const [dueDate, setDueDate] = useState("");

  return (
    <EntryForm
      draftKey={draftKey(userId, incidentId, "follow-up")}
      label="New follow-up"
      submitLabel="Add follow-up"
      textField="description"
      canEdit={members !== null}
      // Follow-ups can be added whether the incident is resolved or reopened.
      resolved={false}
      send={(description) =>
        apiFetch(
          `/api/incidents/${incidentId}/postmortem/follow-ups`,
          jsonBody("POST", { description, ownerId, dueDate }),
        )
      }
      onSaved={() => {
        setOwnerId(null);
        setDueDate("");
      }}
    >
      {(errors) => (
        <>
          <MemberPicker
            label="Owner"
            members={members!}
            value={ownerId}
            placeholder="Choose an owner"
            onChange={setOwnerId}
            error={errors.ownerId}
          />
          <FormField
            label="Due date"
            type="date"
            value={dueDate}
            onChange={(event) => setDueDate(event.target.value)}
            error={errors.dueDate}
          />
        </>
      )}
    </EntryForm>
  );
}
