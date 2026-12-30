"use client";

import { type FormEvent, useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import { useReady } from "@/components/use-ready";

const NO_ERRORS: Record<string, string> = {};

export function ForgotPasswordForm() {
  const [state, setState] = useState<"form" | "busy" | "sent">("form");
  const [error, setError] = useState("");
  const [fields, setFields] = useState(NO_ERRORS);
  const formRef = useFocusInvalid(fields);
  const ready = useReady();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy") return;
    const email = new FormData(event.currentTarget).get("email");
    setState("busy");
    setError("");
    setFields(NO_ERRORS);

    const result = await apiFetch("/api/auth/request-password-reset", jsonBody("POST", { email }));
    setState(result.ok ? "sent" : "form");
    if (result.ok) return;
    if (result.fields) setFields(result.fields);
    else setError(result.message);
  }

  if (state === "sent") {
    return <Alert variant="info">If that account exists, a reset link has been emailed.</Alert>;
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
      <Button type="submit" variant="primary" disabled={!ready} busy={state === "busy"}>
        Email me a link
      </Button>
    </form>
  );
}
