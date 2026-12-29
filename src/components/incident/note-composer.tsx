"use client";

import { apiFetch, jsonBody } from "@/components/api-client";
import { draftKey } from "@/components/drafts/use-draft";
import { EntryForm } from "./entry-form";

type Props = { incidentId: string; userId: string; canEdit: boolean; resolved: boolean };

export function NoteComposer({ incidentId, userId, canEdit, resolved }: Props) {
  return (
    <EntryForm
      draftKey={draftKey(userId, incidentId, "note")}
      label="Note or link"
      submitLabel="Add to timeline"
      textField="text"
      canEdit={canEdit}
      resolved={resolved}
      send={(text) => apiFetch(`/api/incidents/${incidentId}/notes`, jsonBody("POST", { text }))}
    />
  );
}
