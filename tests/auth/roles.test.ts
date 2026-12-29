import { describe, expect, it } from "vitest";
import { assertRole, hasRole, landingPath } from "@/server/auth/roles";

describe("roles", () => {
  it.each([
    ["admin", "/incidents"],
    ["member", "/incidents"],
    ["viewer", "/status"],
  ] as const)("F01-TC08 %s lands on %s", (role, path) => {
    expect(landingPath(role)).toBe(path);
  });

  it.each([
    ["admin", "admin", true],
    ["admin", "member", true],
    ["member", "admin", false],
    ["member", "member", true],
    ["viewer", "admin", false],
    ["viewer", "member", false],
  ] as const)("F01-TC19 %s has level %s: %s", (role, needed, allowed) => {
    expect(hasRole({ role }, needed)).toBe(allowed);
    const check = () => assertRole({ role }, needed);
    if (allowed) expect(check).not.toThrow();
    else expect(check).toThrow(expect.objectContaining({ status: 403, code: "forbidden" }));
  });
});
