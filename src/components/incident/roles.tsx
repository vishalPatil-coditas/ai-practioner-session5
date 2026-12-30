"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody } from "@/components/api-client";
import { SeverityBadge } from "@/components/badges";
import { MemberPicker } from "@/components/member-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { type IncidentView, type Person, type PersonRef, personLabel } from "@/lib/incidents";
import { SeverityDialog } from "./severity-dialog";

type Props = {
  incident: IncidentView;
  /** Who can be chosen. Null shows the roles without controls. */
  members: PersonRef[] | null;
};

export function IncidentRoles({ incident, members }: Props) {
  const { id, status, severity, lead, commsOwner } = incident;
  const unfilled = status === "open" ? "No communications owner yet." : "None recorded";

  return (
    <section
      aria-labelledby="roles-title"
      className="grid gap-3 rounded-lg border border-border bg-card p-4"
    >
      <h2 id="roles-title" className="text-lg font-semibold">
        Roles
      </h2>
      <div className="grid items-start gap-4 sm:grid-cols-3">
        {members ? (
          <RoleSelect
            incidentId={id}
            field="leadId"
            label="Lead"
            holder={lead}
            version={incident.leadVersion}
            members={members}
          />
        ) : (
          <ReadOnly label="Lead">{personLabel(lead)}</ReadOnly>
        )}

        <div className="grid gap-2">
          {members ? (
            <RoleSelect
              incidentId={id}
              field="commsOwnerId"
              label="Communications owner"
              holder={commsOwner}
              version={incident.commsOwnerVersion}
              members={members}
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
            {members && (
              <SeverityDialog
                incidentId={id}
                severity={severity}
                version={incident.severityVersion}
              />
            )}
          </div>
        </ReadOnly>
      </div>
    </section>
  );
}

function ReadOnly({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div role="group" aria-label={label} className="grid gap-1">
      <span className="font-semibold">{label}</span>
      <div className="break-words">{children}</div>
    </div>
  );
}

type RoleSelectProps = {
  incidentId: string;
  field: "leadId" | "commsOwnerId";
  label: string;
  holder: Person | null;
  version: number;
  members: PersonRef[];
};

/** The value picked and the version it replaces. Ignored once a newer version is on screen. */
type Choice = { value: string | null; version: number };

function RoleSelect({ incidentId, field, label, holder, version, members }: RoleSelectProps) {
  const router = useRouter();
  const announce = useAnnounce();
  const [choice, setChoice] = useState<Choice | null>(null);
  const [saving, setSaving] = useState(false);
  const [refreshing, startRefresh] = useTransition();
  const [error, setError] = useState("");
  const [fieldError, setFieldError] = useState("");

  const pending = choice?.version === version ? choice : null;
  // The holder stays listed after they are deactivated or made a viewer.
  const options =
    holder && !members.some((member) => member.id === holder.id)
      ? [{ id: holder.id, name: personLabel(holder) }, ...members]
      : members;

  async function save(value: string | null) {
    if (saving || refreshing) return;
    setChoice({ value, version });
    setSaving(true);
    setError("");
    setFieldError("");
    const result = await apiFetch(
      `/api/incidents/${incidentId}`,
      jsonBody("PATCH", { [field]: value, version }),
    );
    setSaving(false);

    if (result.ok) {
      announce("Saved");
    } else {
      setFieldError(result.fields?.[field] ?? "");
      if (!result.fields) setError(result.message);
      // A request that did not get through keeps the choice, to be sent again.
      if (result.status === 0 || result.status >= 500) return;
      setChoice(null);
      // Only these mean that what is on screen is out of date.
      if (result.status !== 409 && result.status !== 422) return;
    }
    startRefresh(() => router.refresh());
  }

  return (
    <div className="grid gap-2">
      <MemberPicker
        label={label}
        members={options}
        value={pending ? pending.value : (holder?.id ?? null)}
        allowUnfilled={field === "commsOwnerId"}
        onChange={(value) => void save(value)}
        error={fieldError}
      />
      {error && <Alert>{error}</Alert>}
      {error && pending && (
        <Button className="justify-self-start" onClick={() => void save(pending.value)}>
          Retry
        </Button>
      )}
    </div>
  );
}
