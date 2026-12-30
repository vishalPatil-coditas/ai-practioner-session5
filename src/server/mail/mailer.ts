import { getEnv } from "@/server/env";
import { createSesMailer } from "./ses";
import { createSmtpMailer } from "./smtp";

export type MailMessage = { to: string; subject: string; text: string };

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** The only place a transport is chosen. */
export function getMailer(): Mailer {
  const env = getEnv();
  return env.MAIL_TRANSPORT === "ses" ? createSesMailer(env) : createSmtpMailer(env);
}
