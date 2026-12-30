import { SendEmailCommand, SESv2Client } from "@aws-sdk/client-sesv2";
import type { Env } from "@/server/env";
import type { Mailer } from "./mailer";

/** For each of the two attempts, so a stalled send ends before the sender gives up on it. */
const TIMEOUT_MS = 10_000;

let client: SESv2Client | undefined;

/** The region and credentials come from the task's environment and role. */
export function createSesMailer(env: Env): Mailer {
  const ses = (client ??= new SESv2Client({
    maxAttempts: 2,
    requestHandler: {
      connectionTimeout: TIMEOUT_MS,
      requestTimeout: TIMEOUT_MS,
      // Without this the request timeout only logs a warning.
      throwOnRequestTimeout: true,
      // The request timeout stops counting once the response starts.
      socketTimeout: TIMEOUT_MS,
    },
  }));
  return {
    async send({ to, subject, text }) {
      await ses.send(
        new SendEmailCommand({
          FromEmailAddress: env.MAIL_FROM,
          Destination: { ToAddresses: [to] },
          // SES reads content as 7-bit ASCII unless told otherwise.
          Content: {
            Simple: {
              Subject: { Data: subject, Charset: "UTF-8" },
              Body: { Text: { Data: text, Charset: "UTF-8" } },
            },
          },
        }),
      );
    },
  };
}
