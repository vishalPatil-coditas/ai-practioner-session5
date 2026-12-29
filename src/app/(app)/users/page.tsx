import type { Metadata } from "next";
import { requirePageUser } from "@/server/auth/session";
import { listUsers } from "@/server/users/service";
import { UsersPanel } from "./users-panel";

export const metadata: Metadata = { title: "Users · Incident Response" };

export default async function UsersPage() {
  const user = await requirePageUser({ role: "admin", returnTo: "/users" });
  return (
    <>
      <h1 className="text-2xl font-semibold">Users</h1>
      <UsersPanel currentUserId={user.id} initialUsers={await listUsers(user)} />
    </>
  );
}
