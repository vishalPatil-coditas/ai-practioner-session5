import type { Metadata } from "next";
import { findLinkUser } from "@/server/auth/links";
import { LinkNoLongerWorks } from "./link-no-longer-works";
import { SetPasswordForm } from "./set-password-form";

export const metadata: Metadata = { title: "Set your password · Incident Response" };

export default async function SetPasswordPage({ searchParams }: PageProps<"/set-password">) {
  const { token } = await searchParams;
  const user = typeof token === "string" ? await findLinkUser(token) : null;
  if (typeof token !== "string" || !user) return <LinkNoLongerWorks />;
  return <SetPasswordForm token={token} needsName={!user.name} />;
}
