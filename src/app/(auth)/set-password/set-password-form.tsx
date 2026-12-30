"use client";

import Link from "next/link";
import { type FormEvent, useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { FormField } from "@/components/form-field";
import { Alert } from "@/components/ui/alert";
import { Button, buttonVariants } from "@/components/ui/button";
import { useFocusInvalid } from "@/components/use-focus-invalid";
import { useReady } from "@/components/use-ready";
import { PASSWORD_MIN } from "@/lib/validation";
import { LinkNoLongerWorks } from "./link-no-longer-works";

const NO_ERRORS: Record<string, string> = {};

export function SetPasswordForm({ token, needsName }: { token: string; needsName: boolean }) {
  const [state, setState] = useState<"form" | "busy" | "done">("form");
  const [error, setError] = useState("");
  const [fields, setFields] = useState(NO_ERRORS);
  const formRef = useFocusInvalid(fields);
  const ready = useReady();

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (state === "busy") return;
    const form = new FormData(event.currentTarget);
    setState("busy");
    setError("");
    setFields(NO_ERRORS);

    const result = await apiFetch(
      "/api/auth/set-password",
      jsonBody("POST", {
        token,
        password: form.get("password"),
        name: form.get("name") ?? undefined,
      }),
    );
    setState(result.ok ? "done" : "form");
    if (result.ok) return;
    if (result.fields) setFields(result.fields);
    else setError(result.message);
  }

  if (fields.token) return <LinkNoLongerWorks />;
  if (state === "done") {
    return (
      <>
        <h1 className="text-2xl font-semibold">Password set</h1>
        <Alert variant="info">You can now sign in with your new password.</Alert>
        <Link href="/sign-in" className={buttonVariants({ variant: "primary" })}>
          Go to sign in
        </Link>
      </>
    );
  }
  return (
    <>
      <h1 className="text-2xl font-semibold">Set your password</h1>
      <form ref={formRef} method="post" onSubmit={submit} noValidate className="grid gap-4">
        {error && <Alert>{error}</Alert>}
        {needsName && (
          <FormField
            label="Your name"
            name="name"
            autoComplete="name"
            required
            error={fields.name}
          />
        )}
        <FormField
          label="New password"
          name="password"
          type="password"
          autoComplete="new-password"
          required
          hint={`At least ${PASSWORD_MIN} characters.`}
          error={fields.password}
        />
        <Button type="submit" variant="primary" disabled={!ready} busy={state === "busy"}>
          Set password
        </Button>
      </form>
    </>
  );
}
