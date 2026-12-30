import type { Metadata } from "next";
import { requirePageUser } from "@/server/auth/session";
import { listActiveMembers } from "@/server/auth/users";
import { DeclareForm } from "./declare-form";

export const metadata: Metadata = { title: "Declare incident · Incident Response" };

export default async function DeclarePage() {
  const user = await requirePageUser({ role: "member", returnTo: "/incidents/new" });
  return (
    <>
      <h1 className="text-2xl font-semibold">Declare incident</h1>
      <DeclareForm currentUserId={user.id} members={await listActiveMembers()} />
    </>
  );
}
