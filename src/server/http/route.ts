import { randomUUID } from "node:crypto";
import { assertRole } from "@/server/auth/roles";
import { type CurrentUser, requireUser } from "@/server/auth/session";
import { describeError, log } from "@/server/log";
import { AppError, errorResponse, notFound } from "./errors";
import { assertSameOrigin } from "./origin";

type RouteContext<P> = { params: Promise<P> };
type PublicContext<P> = { request: Request; params: P; requestId: string };

/** Origin check on writes, error shape and request ID. For routes that need no session. */
export function publicRoute<P = object>(
  handler: (ctx: PublicContext<P>) => Promise<Response>,
): (request: Request, context: RouteContext<P>) => Promise<Response> {
  return async (request, context) => {
    const requestId = randomUUID();
    const response = await respond(requestId, request, async () => {
      assertSameOrigin(request);
      const params = await context.params;
      // No ID holds a null character, and PostgreSQL refuses to look one up.
      // A route without a dynamic segment has no params.
      if (JSON.stringify(params ?? {}).includes("\\u0000")) throw notFound();
      return handler({ request, params, requestId });
    });
    response.headers.set("x-request-id", requestId);
    // No answer may be kept: the browser would still show it after sign-out.
    response.headers.set("cache-control", "private, no-store");
    return response;
  };
}

/** `publicRoute` plus the session check and, when given, the role check. */
export function apiRoute<P = object>(
  options: { role?: "member" | "admin" },
  handler: (ctx: PublicContext<P> & { user: CurrentUser }) => Promise<Response>,
): (request: Request, context: RouteContext<P>) => Promise<Response> {
  return publicRoute<P>(async (ctx) => {
    const user = await requireUser(ctx.request.headers);
    if (options.role) assertRole(user, options.role);
    return handler({ ...ctx, user });
  });
}

async function respond(
  requestId: string,
  request: Request,
  run: () => Promise<Response>,
): Promise<Response> {
  try {
    return await run();
  } catch (error) {
    if (error instanceof AppError) return errorResponse(error);
    log("error", "Request failed", {
      requestId,
      method: request.method,
      path: new URL(request.url).pathname,
      ...describeError(error),
    });
    return errorResponse(
      new AppError(500, "internal", `Something went wrong. Request ID: ${requestId}`),
    );
  }
}
