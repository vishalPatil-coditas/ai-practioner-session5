import { expect, it } from "vitest";
import { statusUpdateEmail } from "@/server/mail/status-email";

const incident = { id: "inc1", title: "Checkout is failing", severity: "SEV1" } as const;

it("F06-TC01 builds the designed subject and body with both links", () => {
  expect(
    statusUpdateEmail("https://incidents.example.com", incident, "Rolled back.\nWatching."),
  ).toEqual({
    subject: "[SEV1] Checkout is failing: status update",
    body: `SEV1: Checkout is failing

Rolled back.
Watching.

Open the incident: https://incidents.example.com/incidents/inc1
Turn status emails off: https://incidents.example.com/account
`,
  });
});

it("F06-TC01 keeps the subject on one line when the title has line breaks", () => {
  const title = "Checkout\r\nis\nfailing\u2028 badly\rBcc: x@example.com";
  const { subject } = statusUpdateEmail(
    "https://incidents.example.com",
    { ...incident, title },
    "x",
  );
  expect(subject).toBe("[SEV1] Checkout is failing badly Bcc: x@example.com: status update");
});
