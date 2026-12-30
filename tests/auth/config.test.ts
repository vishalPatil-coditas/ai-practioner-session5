import { afterEach, describe, expect, it, vi } from "vitest";
import { register } from "@/instrumentation";
import { createAuth } from "@/server/auth/auth";
import { getEnv, parseEnv } from "@/server/env";

const cookieAttributes = async (APP_URL: string) => {
  const context = await createAuth({ ...getEnv(), APP_URL }).$context;
  return context.authCookies.sessionToken.attributes;
};

describe("F01-TC23 configuration", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("uses secure cookies over HTTPS", async () => {
    expect(await cookieAttributes("https://incidents.example.com")).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: true,
    });
  });

  it("leaves Secure off for HTTP on localhost", async () => {
    expect(await cookieAttributes("http://localhost:3000")).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      secure: false,
    });
  });

  it("stops a production start on a remote HTTP address", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("NEXT_RUNTIME", "nodejs");
    const logged = vi.spyOn(console, "error").mockImplementation(() => {});
    const exit = vi.spyOn(process, "exit").mockImplementation(() => undefined as never);

    vi.stubEnv("APP_URL", "https://incidents.example.com");
    await register();
    expect(exit).not.toHaveBeenCalled();

    vi.stubEnv("APP_URL", "http://incidents.example.com");
    await register();
    expect(exit).toHaveBeenCalledWith(1);
    expect(logged.mock.calls.join()).toContain("APP_URL: must use https in production");
  });

  it("names bad settings without their values and treats empty ones as missing", () => {
    const source = { ...process.env, BETTER_AUTH_SECRET: "too-short", SIGNIN_MAX_FAILURES: "" };
    expect(() => parseEnv(source)).toThrow("BETTER_AUTH_SECRET");
    expect(() => parseEnv(source)).not.toThrow("too-short");
    expect(parseEnv({ ...process.env, SIGNIN_MAX_FAILURES: "" }).SIGNIN_MAX_FAILURES).toBe(5);
  });
});
