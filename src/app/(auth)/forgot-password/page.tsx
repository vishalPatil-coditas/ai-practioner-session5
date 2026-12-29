import type { Metadata } from "next";
import { TextLink } from "@/components/text-link";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Reset password · Incident Response" };

export default function ForgotPasswordPage() {
  return (
    <>
      <h1 className="text-2xl font-semibold">Reset password</h1>
      <ForgotPasswordForm />
      <TextLink href="/sign-in">Back to sign in</TextLink>
    </>
  );
}
