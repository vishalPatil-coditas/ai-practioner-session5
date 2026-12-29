import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import type { Env } from "@/server/env";
import type { Mailer } from "./mailer";

const TIMEOUT_MS = 10_000;

let client: SESv2Client | undefined;

/** The region and credentials come from the task's environment and role. */
export function createSesMailer(env: Env): Mailer {
  const ses = (client ??= new SESv2Client({
    maxAttempts: 2,
    requestHandler: { connectionTimeout: TIMEOUT_MS, requestTimeout: TIMEOUT_MS },
  }));
  return {
    async send({ to, subject, text }) {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: env.MAIL_FROM,
          Destination: { ToAddresses: [to] },
          Content: { Simple: { Subject: { Data: subject }, Body: { Text: { Data: text } } } },
        }),
      );
    },
  };
}
