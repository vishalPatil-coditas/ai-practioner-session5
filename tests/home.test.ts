import { beforeEach, describe, expect, it, vi } from "vitest";
import RootPage from "@/app/page";
import { requirePageUser } from "@/server/auth/session";
import { resetDb } from "./helpers/db";
import { createTestUser } from "./helpers/users";

let cookie = "";
vi.mock("next/headers", () => ({ headers: async () => new Headers({ cookie }) }));

/** `redirect` works by throwing; the target is in the digest. */
const redirectsTo = (path: string) =>
  expect.objectContaining({ digest: expect.stringContaining(`;${path};`) });

beforeEach(async () => {
  cookie = "";
  await resetDb();
});

describe("page access", () => {
  it("F01-TC21 sends signed-out visitors to sign-in and back", async () => {
    await expect(RootPage()).rejects.toEqual(redirectsTo("/sign-in"));
    await expect(requirePageUser({ returnTo: "/users" })).rejects.toEqual(
      redirectsTo("/sign-in?next=%2Fusers"),
    );
  });

  it.each([
    ["viewer", "/status"],
    ["member", "/incidents"],
    ["admin", "/incidents"],
  ] as const)("F01-TC08 the root sends a %s to %s", async (role, path) => {
    ({ cookie } = await createTestUser({ role }));
    await expect(RootPage()).rejects.toEqual(redirectsTo(path));
  });

  it("F01-TC33 sends a viewer away from an admin page", async () => {
    ({ cookie } = await createTestUser({ role: "viewer" }));
    await expect(requirePageUser({ role: "admin" })).rejects.toEqual(redirectsTo("/status"));
  });
});
