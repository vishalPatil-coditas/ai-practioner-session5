import { describe, expect, it } from "vitest";
import { safeNextPath } from "@/server/auth/next-path";

describe("return path after sign-in", () => {
  it.each(["/incidents/1", "/users", "/incidents?state=open#top"])(
    "F03-TC18 follows the app path %s",
    (path) => {
      expect(safeNextPath(path, "/status")).toBe(path);
    },
  );

  it.each([
    "//evil",
    "/\\evil",
    "https://evil",
    "https://evil.example",
    "//evil.example",
    "/\\evil.example",
    "/.//evil.example",
    "/a/..//evil.example",
    "/%2e//evil.example",
    "/\t/evil.example",
    "users",
    "",
    null,
    undefined,
    [],
  ])("F03-TC18 uses the landing page instead of %j", (next) => {
    expect(safeNextPath(next as string | null, "/status")).toBe("/status");
  });
});
