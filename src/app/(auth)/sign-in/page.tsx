import type { Metadata } from "next";
import { TextLink } from "@/components/text-link";
import { safeNextPath } from "@/lib/next-path";
import { SignInForm } from "./sign-in-form";

export const metadata: Metadata = { title: "Sign in · Incident Response" };

export default async function SignInPage({ searchParams }: PageProps<"/sign-in">) {
  const { next } = await searchParams;
  return (
    <>
      <h1 className="text-2xl font-semibold">Sign in</h1>
      <SignInForm next={safeNextPath(next)} />
      <TextLink href="/forgot-password">Forgot password?</TextLink>
    </>
  );
}
