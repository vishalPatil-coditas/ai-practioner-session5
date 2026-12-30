import { SESv2Client } from "@aws-sdk/client-sesv2";
import { afterEach, expect, it, vi } from "vitest";
import { getMailer } from "@/server/mail/mailer";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

it("sends plain text through SES when MAIL_TRANSPORT is ses", async () => {
  vi.stubEnv("MAIL_TRANSPORT", "ses");
  vi.stubEnv("AWS_REGION", "ap-south-1");
  const send = vi.spyOn(SESv2Client.prototype, "send").mockImplementation(async () => ({}));

  await getMailer().send({ to: "sam@example.com", subject: "Hello", text: "Body" });

  expect(send.mock.calls[0]![0].input).toEqual({
    FromEmailAddress: process.env.MAIL_FROM,
    Destination: { ToAddresses: ["sam@example.com"] },
    Content: { Simple: { Subject: { Data: "Hello" }, Body: { Text: { Data: "Body" } } } },
  });
});
