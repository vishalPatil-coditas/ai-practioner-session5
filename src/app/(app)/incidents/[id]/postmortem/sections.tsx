"use client";

import { apiFetch, jsonBody } from "@/components/api-client";
import { EditableField } from "@/components/conflict/editable-field";
import { draftKey } from "@/components/drafts/use-draft";
import { type PostmortemView, SECTION_FIELDS, SECTION_LABELS } from "@/lib/postmortem";

type Props = {
  incidentId: string;
  userId: string;
  sections: PostmortemView["sections"];
  canEdit: boolean;
};

export function PostmortemSections({ incidentId, userId, sections, canEdit }: Props) {
  const url = `/api/incidents/${incidentId}/postmortem/sections`;
  return SECTION_FIELDS.map((field) => (
    <div key={field} className="rounded-lg border border-border bg-card p-4">
      <EditableField
        label={SECTION_LABELS[field]}
        emptyMessage="Not written yet."
        draftKey={draftKey(userId, incidentId, `postmortem-${field}`)}
        current={{ value: sections[field].body, version: sections[field].version }}
        canEdit={canEdit}
        send={(value, version) => apiFetch(url, jsonBody("PATCH", { [field]: value, version }))}
      />
    </div>
  ));
}
