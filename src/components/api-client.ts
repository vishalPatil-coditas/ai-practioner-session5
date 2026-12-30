export type ApiResult<T> =
  | { ok: true; data: T }
  | {
      ok: false;
      status: number;
      code: string;
      message: string;
      fields?: Record<string, string>;
      current?: { value: unknown; version: number };
    };

const NETWORK_ERROR = {
  ok: false,
  status: 0,
  code: "network",
  message: "Could not reach the server. Check your connection and try again.",
} as const;

/**
 * Calls our API and never throws. When the session has ended, it also goes to sign-in and
 * returns to this page afterwards.
 */
export async function apiFetch<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  let response: Response;
  let body: unknown;
  try {
    response = await fetch(url, init);
    body = await response.json().catch(() => null);
  } catch {
    return NETWORK_ERROR;
  }
  if (response.ok) return { ok: true, data: body as T };

  if (response.status === 401 && !url.startsWith("/api/auth/")) {
    const here = window.location.pathname + window.location.search;
    // A full load clears what the last user saw.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign(`/sign-in?next=${encodeURIComponent(here)}`);
  }
  const error = (body as { error?: Omit<ApiResult<T> & { ok: false }, "ok" | "status"> } | null)
    ?.error;
  return {
    code: "internal",
    message: "Something went wrong. Try again.",
    ...error,
    ok: false,
    status: response.status,
  };
}

/** `init` for a JSON write. */
export function jsonBody(method: "POST" | "PATCH", body: unknown = {}): RequestInit {
  return { method, headers: { "content-type": "application/json" }, body: JSON.stringify(body) };
}
