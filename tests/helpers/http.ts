type Options = {
  method?: string;
  body?: unknown;
  cookie?: string;
  /** `null` leaves the header out. */
  origin?: string | null;
  address?: string;
};

type Handler<P> = (request: Request, context: { params: Promise<P> }) => Promise<Response>;

/** Calls a route handler the way the app's own pages do. */
export async function call<P>(
  handler: Handler<P>,
  params: P,
  { method = "GET", body, cookie, origin = "http://localhost:3000", address }: Options = {},
) {
  const headers = new Headers();
  if (cookie) headers.set("cookie", cookie);
  if (origin) headers.set("origin", origin);
  if (address) headers.set("x-forwarded-for", address);
  if (body !== undefined) headers.set("content-type", "application/json");

  const response = await handler(
    new Request("http://localhost:3000/api/test", {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    }),
    { params: Promise.resolve(params) },
  );
  return { status: response.status, body: await response.json(), response };
}
