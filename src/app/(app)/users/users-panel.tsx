"use client";

import { useState } from "react";
import { useAnnounce } from "@/components/announcer";
import { apiFetch, jsonBody, MAIL_TIMEOUT_MS } from "@/components/api-client";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { type Column, DataList } from "@/components/data-list";
import { Alert } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { NativeSelect } from "@/components/ui/native-select";
import type { ManagedUser } from "@/lib/users";
import { InviteForm } from "./invite-form";

const ROLE_LABELS = { admin: "Admin", member: "Member", viewer: "Viewer" };
const STATE_LABELS = {
  active: "Active",
  invited: "Invited",
  invite_expired: "Invite expired",
  deactivated: "Deactivated",
};

type Props = { currentUserId: string; initialUsers: ManagedUser[] };
type ChangeResult = { user: ManagedUser; emailSent?: boolean };

export function UsersPanel({ currentUserId, initialUsers }: Props) {
  const [users, setUsers] = useState(initialUsers);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const announce = useAnnounce();

  const describe = (user: ManagedUser) => user.name || user.email;

  /** Saves one change and returns a message if it failed. */
  async function change(user: ManagedUser, body: object, done: string): Promise<string | void> {
    if (busyId) return "Wait for the previous change to finish.";
    setBusyId(user.id);
    setError("");
    const result = await apiFetch<ChangeResult>(
      `/api/users/${user.id}`,
      jsonBody("PATCH", body),
      MAIL_TIMEOUT_MS,
    );
    setBusyId(null);
    if (!result.ok) return Object.values(result.fields ?? {})[0] ?? result.message;

    const updated = result.data.user;
    setUsers((current) => current.map((item) => (item.id === updated.id ? updated : item)));
    if (result.data.emailSent === false) return emailFailed(updated);
    announce(done);
  }

  async function changeInRow(user: ManagedUser, body: object, done: string) {
    const failure = await change(user, body, done);
    if (failure) setError(failure);
  }

  function invited({ user, emailSent }: ChangeResult) {
    setUsers((current) => [...current, user]);
    setError(emailSent === false ? emailFailed(user) : "");
    if (emailSent !== false) announce(`Invite sent to ${user.email}`);
  }

  const canChange = (user: ManagedUser) =>
    user.id !== currentUserId && user.state !== "deactivated";

  const columns: Column<ManagedUser>[] = [
    {
      header: "Name",
      cell: (user) => user.name || <span className="text-muted-foreground">Not joined yet</span>,
    },
    { header: "Email", cell: (user) => <span className="break-all">{user.email}</span> },
    {
      header: "Role",
      cell: (user) =>
        canChange(user) ? (
          <NativeSelect
            aria-label={`Role of ${describe(user)}`}
            className="sm:w-auto"
            value={user.role}
            disabled={busyId === user.id}
            onChange={(event) => void changeInRow(user, { role: event.target.value }, "Saved")}
          >
            {Object.entries(ROLE_LABELS).map(([role, label]) => (
              <option key={role} value={role}>
                {label}
              </option>
            ))}
          </NativeSelect>
        ) : (
          ROLE_LABELS[user.role]
        ),
    },
    { header: "State", cell: (user) => STATE_LABELS[user.state] },
    {
      header: "Actions",
      cell: (user) => {
        if (user.id === currentUserId) return <span className="text-muted-foreground">You</span>;
        if (!canChange(user)) return null;
        return (
          <div className="flex flex-wrap gap-2">
            {user.state !== "active" && (
              <Button
                aria-label={`Resend invite to ${user.email}`}
                busy={busyId === user.id}
                onClick={() =>
                  void changeInRow(user, { resendInvite: true }, `Invite sent to ${user.email}`)
                }
              >
                Resend invite
              </Button>
            )}
            <ConfirmDialog
              trigger={
                <Button variant="destructive" aria-label={`Deactivate ${describe(user)}`}>
                  Deactivate
                </Button>
              }
              title={`Deactivate ${describe(user)}?`}
              description="They lose access at once and their links stop working. Their name stays on past entries. This cannot be undone in the app."
              confirmLabel="Deactivate"
              destructive
              onConfirm={() => change(user, { active: false }, "User deactivated")}
            />
          </div>
        );
      },
    },
  ];

  return (
    <>
      <InviteForm onInvited={invited} />
      {error && <Alert>{error}</Alert>}
      <section className="rounded-lg border border-border bg-card p-3">
        <DataList label="Users" columns={columns} rows={users} rowKey={(user) => user.id} />
      </section>
    </>
  );
}

function emailFailed(user: ManagedUser): string {
  return `The account for ${user.email} is saved, but the invite email could not be sent. Use Resend invite to try again.`;
}
