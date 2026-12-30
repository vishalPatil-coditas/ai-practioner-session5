import type { Metadata } from "next";
import { SignOutButton } from "@/components/app-shell/sign-out-button";
import { requirePageUser } from "@/server/auth/session";
import { getPreferences } from "@/server/users/preferences";
import { StatusEmailToggle } from "./status-email-toggle";

export const metadata: Metadata = { title: "Account · Incident Response" };

export default async function AccountPage() {
  const user = await requirePageUser({ returnTo: "/account" });
  const { statusEmails } = await getPreferences(user.id);
  return (
    <div className="grid max-w-md gap-4 rounded-lg border border-border bg-card p-4">
      <h1 className="text-2xl font-semibold">Account</h1>
      <p className="break-words">
        {user.name} <span className="text-muted-foreground">· {user.email}</span>
      </p>
      <StatusEmailToggle initial={statusEmails} />
      <SignOutButton />
    </div>
  );
}
