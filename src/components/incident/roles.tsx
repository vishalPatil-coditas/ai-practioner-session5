"use client";

import { useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { SeverityBadge } from "@/components/badges";
import { RESOLVED_MESSAGE } from "@/components/conflict/versioned-save";
import { VersionedSelect } from "@/components/conflict/versioned-select";
import { Alert } from "@/components/ui/alert";
import { type IncidentView, type Person, type PersonRef, personLabel } from "@/lib/incidents";
import { SeverityDialog } from "./severity-dialog";
import { useLostSelect } from "./use-lost-select";

type Props = {
  incident: IncidentView;
  /** Who can be chosen. Null shows the roles without controls. */
  members: PersonRef[] | null;
};

export function IncidentRoles({ incident, members }: Props) {
  const { id, status, severity, lead, commsOwner } = incident;
  const unfilled = status === "open" ? "No communications owner yet." : "None recorded";
  // An open severity dialog stays when a live update takes the controls away.
  const [choosing, setChoosing] = useState(false);
  // Kept here because a resolved incident takes the controls, and what they said, away.
  const { lost, refused, setRefused, ...watchSelects } = useLostSelect(status === "resolved");

  async function save(change: Record<string, unknown>) {
    const result = await apiFetch(`/api/incidents/${id}`, jsonBody("PATCH", change));
    if (!result.ok && result.code === "incident_resolved") setRefused(true);
    return result;
  }

  return (
    <section
      aria-labelledby="roles-title"
      {...watchSelects}
      className="grid gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="roles-title" className="text-lg font-semibold">
        Roles
      </h2>
      {(refused || lost) && status === "resolved" && (
        <Alert variant="warning">{RESOLVED_MESSAGE}</Alert>
      )}
      <div className="grid items-start gap-4 sm:grid-cols-3">
        {members ? (
          <VersionedSelect<string>
            label="Lead"
            options={choices(members, lead)}
            current={{ value: lead.id, version: incident.leadVersion }}
            revision={incident.revision}
            send={(leadId, version) => save({ leadId, version })}
          />
        ) : (
          <ReadOnly label="Lead">{personLabel(lead)}</ReadOnly>
        )}

        <div className="grid gap-2">
          {members ? (
            <VersionedSelect<string | null>
              label="Communications owner"
              options={[{ value: null, label: "Unfilled" }, ...choices(members, commsOwner)]}
              current={{ value: commsOwner?.id ?? null, version: incident.commsOwnerVersion }}
              revision={incident.revision}
              send={(commsOwnerId, version) => save({ commsOwnerId, version })}
            />
          ) : (
            <ReadOnly label="Communications owner">
              {commsOwner && personLabel(commsOwner)}
            </ReadOnly>
          )}
          {!commsOwner && <Alert variant="warning">{unfilled}</Alert>}
        </div>

        <ReadOnly label="Severity">
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={severity} />
            {(members || choosing) && (
              <SeverityDialog
                severity={severity}
                version={incident.severityVersion}
                revision={incident.revision}
                onOpenChange={setChoosing}
                send={(chosen, version) => save({ severity: chosen, version })}
              />
            )}
          </div>
        </ReadOnly>
      </div>
    </section>
  );
}

/** Active members, and the holder, who stays listed after being deactivated or made a viewer. */
function choices(members: PersonRef[], holder: Person | null) {
  const listed =
    holder && !members.some((member) => member.id === holder.id)
      ? [{ id: holder.id, name: personLabel(holder) }, ...members]
      : members;
  return listed.map(({ id, name }) => ({ value: id, label: name }));
}

function ReadOnly({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1">
      <span className="font-semibold">{label}</span>
      <div className="wrap-anywhere">{children}</div>
    </div>
  );
}
