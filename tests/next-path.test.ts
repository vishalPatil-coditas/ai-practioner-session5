import { expect, it } from "vitest";
import { safeNextPath } from "@/lib/next-path";

it.each(["/users", "/incidents?state=open#top"])("keeps the app path %s", (path) => {
  expect(safeNextPath(path)).toBe(path);
});

it.each([
  "https://evil.example",
  "//evil.example",
  "/\\evil.example",
  "/.//evil.example",
  "/a/..//evil.example",
  "/%2e//evil.example",
  "users",
  "",
  undefined,
  [],
])("refuses %s", (next) => {
  expect(safeNextPath(next)).toBeNull();
});
