const BASE = "http://app.invalid";

/** The page to return to after sign-in: `next` if it is a path inside this app, else `fallback`. */
export function safeNextPath(next: string | null, fallback: string): string {
  if (typeof next !== "string" || !next.startsWith("/") || !URL.canParse(next, BASE)) {
    return fallback;
  }
  const url = new URL(next, BASE);
  // "//host" and "/\host" parse to another origin. "/.//host" keeps ours but normalises to the
  // path "//host", which a browser would then read as another host.
  if (url.origin !== BASE || url.pathname.startsWith("//")) return fallback;
  return `${url.pathname}${url.search}${url.hash}`;
}
