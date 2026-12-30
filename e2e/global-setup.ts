import { execFileSync } from "node:child_process";
import { getDb } from "@/server/db";
import { resetDb } from "../tests/helpers/db";

/** Applies all migrations and empties the test database. Tests create their own users. */
export default async function globalSetup(): Promise<void> {
  execFileSync("npx", ["prisma", "migrate", "deploy"], { stdio: "pipe", env: process.env });
  await resetDb();
  await getDb().$disconnect();
}
