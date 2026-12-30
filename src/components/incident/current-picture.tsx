"use client";

import { apiFetch, jsonBody } from "@/components/api-client";
import { EditableField } from "@/components/conflict/editable-field";
import { draftKey } from "@/components/drafts/use-draft";
import type { IncidentView } from "@/lib/incidents";

type Props = { incident: IncidentView; userId: string; canEdit: boolean };

const FIELDS = [
  { field: "impact", label: "Impact" },
  { field: "understanding", label: "Current understanding" },
] as const;

export function CurrentPicture({ incident, userId, canEdit }: Props) {
  return FIELDS.map(({ field, label }) => (
    <div key={field} className="rounded-lg border border-border bg-card p-4">
      <EditableField
        label={label}
        emptyMessage={`No ${field} recorded yet.`}
        draftKey={draftKey(userId, incident.id, field)}
        current={{ value: incident[field], version: incident[`${field}Version`] }}
        canEdit={canEdit}
        incidentResolved={incident.status === "resolved"}
        send={(value, version) =>
          apiFetch(`/api/incidents/${incident.id}`, jsonBody("PATCH", { [field]: value, version }))
        }
      />
    </div>
  ));
}
