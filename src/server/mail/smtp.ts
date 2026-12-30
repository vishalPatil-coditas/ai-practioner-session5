import { createTransport } from "nodemailer";
import type { Env } from "@/server/env";
import type { Mailer } from "./mailer";

const TIMEOUT_MS = 10_000;

/** For the local mail catcher. */
export function createSmtpMailer(env: Env): Mailer {
  const transport = createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    connectionTimeout: TIMEOUT_MS,
    greetingTimeout: TIMEOUT_MS,
    socketTimeout: TIMEOUT_MS,
  });
  return {
    async send({ to, subject, text }) {
      await transport.sendMail({ from: env.MAIL_FROM, to, subject, text });
    },
  };
}
