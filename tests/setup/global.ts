import { execFileSync } from "node:child_process";
import "./env";
import { assertTestDatabase } from "../helpers/db";

/** Migrates the test database once. Prisma creates it if it is missing. */
export default function setup(): void {
  assertTestDatabase();
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "pipe", env: process.env });
}
