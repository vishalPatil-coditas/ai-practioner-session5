import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getDb } from "@/server/db";
import { seedFirstAdmin } from "@/server/users/seed";
import { resetDb } from "../helpers/db";
import { mailTo, waitForMail } from "../helpers/mail";
import { signInCookie, TEST_PASSWORD, uniqueEmail } from "../helpers/users";

beforeEach(resetDb);
afterEach(() => vi.unstubAllEnvs());

describe("F01-TC28 first admin", () => {
  it("creates one admin with a password, once", async () => {
    const email = uniqueEmail("admin");
    const input = { email, name: "First Admin", password: TEST_PASSWORD };
    expect(await seedFirstAdmin(input)).toBe("created");
    expect(await seedFirstAdmin({ ...input, email: uniqueEmail("admin") })).toBe("exists");

    expect(await getDb().user.findMany()).toMatchObject([
      { email, name: "First Admin", role: "admin" },
    ]);
    await expect(signInCookie(email)).resolves.toBeTruthy();
    expect(await mailTo(email)).toEqual([]);
  });

  it("emails an invite when no password is given, once", async () => {
    const input = { email: uniqueEmail("admin"), name: "First Admin" };
    expect(await seedFirstAdmin(input)).toBe("created");
    expect(await seedFirstAdmin(input)).toBe("exists");
    expect((await waitForMail(input.email)).text).toContain("as an admin");
    expect(await mailTo(input.email)).toHaveLength(1);
    expect(await getDb().user.count()).toBe(1);
  });

  it("leaves nothing behind when the invite cannot be sent, so it can rerun", async () => {
    const input = { email: uniqueEmail("admin"), name: "First Admin" };
    vi.stubEnv("SMTP_PORT", "1");
    await expect(seedFirstAdmin(input)).rejects.toThrow();
    expect(await getDb().user.count()).toBe(0);
    vi.unstubAllEnvs();
    expect(await seedFirstAdmin(input)).toBe("created");
  });

  it("refuses a password for a deployed app", async () => {
    vi.stubEnv("APP_URL", "https://incidents.example.com");
    const input = { email: uniqueEmail(), name: "First Admin", password: TEST_PASSWORD };
    await expect(seedFirstAdmin(input)).rejects.toThrow("SEED_ADMIN_PASSWORD");
    expect(await getDb().user.count()).toBe(0);
  });
});
