import { SESv2Client } from "@aws-sdk/client-sesv2";
import { afterEach, describe, expect, it, vi } from "vitest";
import { parseEnv } from "@/server/env";
import { getMailer, isAllowedAddress } from "@/server/mail/mailer";

const allowList = (value?: string) =>
  parseEnv({ ...process.env, EMAIL_ALLOWLIST: value }).EMAIL_ALLOWLIST;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("F06-TC14 email allow list", () => {
  it("allows everyone when unset or empty", () => {
    for (const value of [undefined, ""]) {
      expect(isAllowedAddress("anyone@elsewhere.test", allowList(value))).toBe(true);
    }
  });

  it("passes only listed addresses and domains, case ignored", () => {
    const list = allowList(" Sam@Elsewhere.test , @Example.COM,");
    for (const address of ["sam@elsewhere.test", "SAM@ELSEWHERE.TEST", "Kim@EXAMPLE.com"]) {
      expect(isAllowedAddress(address, list), address).toBe(true);
    }
    for (const address of [
      "kim@elsewhere.test",
      "sam@elsewhere.test.evil.test",
      "kim@example.com.evil.test",
      "kim@notexample.com",
      "kim@sub.example.com",
    ]) {
      expect(isAllowedAddress(address, list), address).toBe(false);
    }
  });

  it("is applied by the mailer to every email", async () => {
    vi.stubEnv("MAIL_TRANSPORT", "ses");
    vi.stubEnv("AWS_REGION", "ap-south-1");
    vi.stubEnv("EMAIL_ALLOWLIST", "@example.com");
    const send = vi.spyOn(SESv2Client.prototype, "send").mockImplementation(async () => ({}));
    const message = { subject: "Reset your password", text: "Body" };

    await expect(
      getMailer().send({ ...message, to: "sam@example.com.evil.test" }),
    ).rejects.toMatchObject({ name: "AddressNotAllowed" });
    expect(send).not.toHaveBeenCalled();

    await getMailer().send({ ...message, to: "sam@example.com" });
    expect(send).toHaveBeenCalledOnce();
  });
});
