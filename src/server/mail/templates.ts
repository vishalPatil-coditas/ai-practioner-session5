import type { Role } from "@/server/auth/roles";
import { INVITE_TTL_HOURS, RESET_TTL_HOURS } from "@/server/auth/links";
import type { MailMessage } from "./mailer";

export function inviteEmail(to: string, role: Role, url: string): MailMessage {
  const article = role === "admin" ? "an" : "a";
  return {
    to,
    subject: "You are invited to Incident Response",
    text: `You have been invited to Incident Response as ${article} ${role}.

Set your password to join:
${url}

The link works once and expires in ${INVITE_TTL_HOURS} hours. If it has expired, ask your admin to resend the invite.
`,
  };
}

export function resetEmail(to: string, url: string): MailMessage {
  return {
    to,
    subject: "Reset your password",
    text: `Someone asked to reset your Incident Response password. Set a new one here:
${url}

The link works once and expires in ${RESET_TTL_HOURS} hour. If you did not ask for this, ignore this email.
`,
  };
}
