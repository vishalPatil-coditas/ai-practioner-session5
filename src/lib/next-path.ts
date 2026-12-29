const BASE = "http://app.invalid";

/** The page to return to after sign-in, or null unless it is a path inside this app. */
export function safeNextPath(next: unknown): string | null {
  if (typeof next !== "string" || !next.startsWith("/")) return null;
  const url = URL.canParse(next, BASE) ? new URL(next, BASE) : null;
  // "//host" and "/\host" parse to another origin. "/.//host" keeps ours but normalises to the
  // path "//host", which a browser would then read as another host.
  if (url?.origin !== BASE || url.pathname.startsWith("//")) return null;
  return `${url.pathname}${url.search}${url.hash}`;
}
