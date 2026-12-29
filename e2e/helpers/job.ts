import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** Runs the scheduled job against the app's database and mail catcher. */
export async function runJob(): Promise<void> {
  await promisify(execFile)("npm", ["run", "job"], { env: process.env });
}
