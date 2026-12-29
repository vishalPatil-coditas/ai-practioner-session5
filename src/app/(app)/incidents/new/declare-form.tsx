"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useEffect, useRef, useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { draftKey, useDraft } from "@/components/drafts/use-draft";
import { FormField, SelectField } from "@/components/form-field";
import { SecretsWarning } from "@/components/free-text-area";
import { MemberPicker } from "@/components/member-picker";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import { useReady } from "@/components/use-ready";
import { type IncidentView, type PersonRef, SEVERITY_MEANINGS } from "@/lib/incidents";

type Props = { currentUserId: string; members: PersonRef[] };

const NO_ERRORS: Record<string, string> = {};

export function DeclareForm({ currentUserId, members }: Props) {
  const router = useRouter();
  const [leadId, setLeadId] = useState(currentUserId);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState(NO_ERRORS);
  const formRef = useFocusInvalid(fields);
  const ready = useReady();
  const { draft, setDraft, clear } = useDraft(draftKey(currentUserId, "new", "title"));
  const titleRef = useRef<HTMLInputElement>(null);

  // Keeps what was typed and chosen before the page's script was ready. The next render would
  // put the title and the lead back to what the script holds.
  useEffect(() => {
    const typed = titleRef.current?.value;
    if (typed) setDraft(typed);
    const lead = formRef.current?.elements.namedItem("leadId");
    if (lead instanceof HTMLSelectElement) setLeadId(lead.value);
  }, [setDraft, formRef]);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const data = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFields(NO_ERRORS);

    const result = await apiFetch<{ incident: IncidentView }>(
      "/api/incidents",
      jsonBody("POST", {
        title: data.get("title"),
        severity: data.get("severity") ?? undefined,
        leadId,
        isPractice: data.has("isPractice"),
      }),
    );
    // Stays busy while the incident page loads, so it cannot be declared twice.
    if (result.ok) {
      clear();
      return router.push(`/incidents/${result.data.incident.id}`);
    }

    setBusy(false);
    if (result.fields) setFields(result.fields);
    else setError(result.message);
  }

  return (
    <form
      ref={formRef}
      method="post"
      onSubmit={submit}
      noValidate
      className="grid max-w-xl gap-4 rounded-lg border border-border bg-card p-4"
    >
      {error && <Alert>{error}</Alert>}
      <FormField
        ref={titleRef}
        label="Title"
        name="title"
        autoComplete="off"
        required
        value={draft?.text ?? ""}
        onChange={(event) => setDraft(event.target.value)}
        hint={<SecretsWarning />}
        error={fields.title}
      />
      <SelectField
        label="Severity"
        name="severity"
        defaultValue=""
        required
        error={fields.severity}
      >
        <option value="" disabled>
          Choose a severity
        </option>
        {Object.entries(SEVERITY_MEANINGS).map(([level, meaning]) => (
          <option key={level} value={level}>
            {level}: {meaning}
          </option>
        ))}
      </SelectField>
      <MemberPicker
        label="Lead"
        name="leadId"
        members={members}
        value={leadId}
        onChange={(value) => setLeadId(value!)}
        error={fields.leadId}
      />
      <label className="flex min-h-10 items-center gap-2">
        <input type="checkbox" name="isPractice" className="size-5 accent-primary" />
        Practice incident
      </label>
      <Button
        type="submit"
        variant="primary"
        disabled={!ready}
        busy={busy}
        className="justify-self-start"
      >
        Declare incident
      </Button>
    </form>
  );
}
