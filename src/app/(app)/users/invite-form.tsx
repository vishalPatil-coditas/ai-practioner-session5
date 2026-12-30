"use client";

import { type FormEvent, useState } from "react";
import { apiFetch, jsonBody, MAIL_TIMEOUT_MS } from "@/components/api-client";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import type { ManagedUser } from "@/lib/users";

type InviteResult = { user: ManagedUser; emailSent: boolean };

const NO_ERRORS: Record<string, string> = {};

export function InviteForm({ onInvited }: { onInvited: (result: InviteResult) => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState(NO_ERRORS);
  const formRef = useFocusInvalid(fields);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = event.currentTarget;
    const { email, role } = Object.fromEntries(new FormData(form));
    setBusy(true);
    setError("");
    setFields(NO_ERRORS);

    const result = await apiFetch<InviteResult>(
      "/api/users",
      jsonBody("POST", { email, role }),
      MAIL_TIMEOUT_MS,
    );
    setBusy(false);
    if (result.ok) {
      form.reset();
      onInvited(result.data);
    } else if (result.fields) {
      setFields(result.fields);
    } else {
      setError(result.message);
    }
  }

  return (
    <section className="grid gap-3 rounded-lg border border-border bg-card p-4">
      <h2 className="text-lg font-semibold">Invite</h2>
      {error && <Alert>{error}</Alert>}
      <form
        ref={formRef}
        onSubmit={submit}
        noValidate
        className="grid gap-4 sm:grid-cols-[minmax(0,24rem)_auto_auto] sm:items-start sm:justify-start"
      >
        <FormField
          label="Email"
          name="email"
          type="email"
          autoComplete="off"
          required
          error={fields.email}
        />
        <div className="grid gap-1">
          <label htmlFor="invite-role" className="font-semibold">
            Role
          </label>
          <NativeSelect id="invite-role" name="role" defaultValue="member">
            <option value="member">Member</option>
            <option value="viewer">Viewer</option>
          </NativeSelect>
        </div>
        <Button type="submit" variant="primary" busy={busy} className="sm:mt-7">
          Send invite
        </Button>
      </form>
    </section>
  );
}
