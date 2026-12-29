import { getEnv } from "./env";
import { log } from "./log";

/** Next.js keeps running when its startup hook throws, so the process is ended here. */
export function checkEnvOrExit(): void {
  try {
    getEnv();
  } catch (error) {
    // Safe to log: the message names settings, never their values.
    log("error", error instanceof Error ? error.message : "Invalid environment");
    process.exit(1);
  }
}
