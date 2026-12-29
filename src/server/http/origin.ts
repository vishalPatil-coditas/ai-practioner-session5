import { getEnv } from "@/server/env";
import { forbidden } from "./errors";

const READ_METHODS = new Set(["GET", "HEAD", "OPTIONS"]);

/** Refuses a write that did not come from the app's own pages. */
export function assertSameOrigin(request: Request): void {
  if (READ_METHODS.has(request.method)) return;
  if (request.headers.get("origin") !== getEnv().APP_URL) {
    throw forbidden("This request did not come from the app.");
  }
}
