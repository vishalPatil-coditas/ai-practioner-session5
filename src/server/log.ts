type Level = "info" | "warn" | "error";

/** Writes one JSON line. Never pass passwords, tokens or incident text. */
export function log(level: Level, message: string, fields: object = {}): void {
  console[level](JSON.stringify({ time: new Date().toISOString(), level, message, ...fields }));
}

/**
 * What is safe to log about an unexpected error. The message is left out because database
 * errors can quote the values being saved.
 */
export function describeError(error: unknown): object {
  if (!(error instanceof Error)) return { errorType: typeof error };
  const code = "code" in error && typeof error.code === "string" ? error.code : undefined;
  const stack = error.stack?.split("\n").filter((line) => /^\s+at /.test(line));
  return { errorType: error.name, errorCode: code, stack: stack?.slice(0, 10) };
}
