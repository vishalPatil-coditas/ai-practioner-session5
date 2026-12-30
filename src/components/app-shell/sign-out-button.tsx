"use client";

import { useState } from "react";
import { apiFetch, jsonBody } from "@/components/api-client";
import { clearAllDrafts } from "@/components/drafts/use-draft";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";

export function SignOutButton() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function signOut() {
    setBusy(true);
    setError("");
    const result = await apiFetch("/api/auth/sign-out", jsonBody("POST"));
    if (result.ok) {
      clearAllDrafts();
      // A full load, so nothing of the signed-in pages stays in memory.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      window.location.assign("/sign-in");
      return;
    }
    setBusy(false);
    setError(result.message);
  }

  return (
    <div className="grid justify-items-start gap-3">
      {error && <Alert>{error}</Alert>}
      <Button busy={busy} onClick={() => void signOut()}>
        Sign out
      </Button>
    </div>
  );
}
