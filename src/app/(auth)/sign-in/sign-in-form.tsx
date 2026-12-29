"use client";

import { type FormEvent, useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { disableUnloadWarning, setDraftOwner } from "@/components/drafts/use-draft";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import { useReady } from "@/components/use-ready";
import { safeNextPath } from "@/server/auth/next-path";
import { landingPath, type Role } from "@/server/auth/roles";

const NO_ERRORS: Record<string, string> = {};

export function SignInForm({ next }: { next: string | null }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [fields, setFields] = useState(NO_ERRORS);
  const formRef = useFocusInvalid(fields);
  const ready = useReady();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const form = new FormData(event.currentTarget);
    setBusy(true);
    setError("");
    setFields(NO_ERRORS);

    const result = await apiFetch<{ user: { id: string; role: Role } }>(
      "/api/auth/sign-in/email",
      jsonBody("POST", { email: form.get("email"), password: form.get("password") }),
    );
    if (result.ok) {
      // Drafts kept from before the session ended stay, so leaving needs no warning.
      disableUnloadWarning();
      setDraftOwner(result.data.user.id);
      // A full load, so no page cached for another user is shown.
      window.location.assign(safeNextPath(next, landingPath(result.data.user.role)));
      return;
    }
    setBusy(false);
    if (result.fields) setFields(result.fields);
    else setError(result.message);
  }

  return (
    <form ref={formRef} method="post" onSubmit={submit} noValidate className="grid gap-4">
      {error && <Alert>{error}</Alert>}
      <FormField
        label="Email"
        name="email"
        type="email"
        autoComplete="username"
        required
        error={fields.email}
      />
      <FormField
        label="Password"
        name="password"
        type="password"
        autoComplete="current-password"
        required
        error={fields.password}
      />
      <Button type="submit" variant="primary" disabled={!ready} busy={busy}>
        Sign in
      </Button>
    </form>
  );
}
