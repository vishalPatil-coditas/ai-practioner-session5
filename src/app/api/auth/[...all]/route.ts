import { z } from "zod";
import { emailSchema } from "@/lib/validation";
import { getAuth } from "@/server/auth/auth";
import { CLIENT_ADDRESS_HEADER, clientAddress } from "@/server/auth/client-address";
import { releaseSignInAttempt, reserveSignInAttempt } from "@/server/auth/rate-limit";
import { getEnv } from "@/server/env";
import { notFound, rateLimited, unauthorized } from "@/server/http/errors";
import { publicRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";

type Params = { all: string[] };

const signInSchema = z.object({
  email: emailSchema,
  password: z.string("Enter your password.").min(1, "Enter your password."),
});
const resetSchema = z.object({ email: emailSchema });

/**
 * Passes a request to Better Auth with a fixed path, our own body and a client address the
 * client cannot forge. Only the paths named in this file are reachable.
 */
async function forward(request: Request, path: string, body?: object): Promise<Response> {
  const headers = new Headers(request.headers);
  headers.set(CLIENT_ADDRESS_HEADER, clientAddress(request.headers));
  headers.delete("content-length");
  if (request.method === "POST") headers.set("content-type", "application/json");

  const response = await getAuth().handler(
    new Request(`${getEnv().APP_URL}/api/auth/${path}`, {
      method: request.method,
      headers,
      body: request.method === "POST" ? JSON.stringify(body ?? {}) : undefined,
    }),
  );
  if (response.status === 429) throw rateLimited();
  if (response.status >= 500) throw new Error(`Better Auth failed on ${path}`);
  return response;
}

async function signIn(request: Request): Promise<Response> {
  const body = await parseBody(request, signInSchema);
  const attempt = await reserveSignInAttempt(clientAddress(request.headers));
  const response = await forward(request, "sign-in/email", body);
  // One answer for a wrong password, unknown address, deactivated account and unused invite.
  if (!response.ok) throw unauthorized("Email or password is incorrect.");
  await releaseSignInAttempt(attempt);
  return response;
}

export const GET = publicRoute<Params>(async ({ request, params }) => {
  if (params.all.join("/") !== "get-session") throw notFound();
  return forward(request, "get-session");
});

export const POST = publicRoute<Params>(async ({ request, params }) => {
  switch (params.all.join("/")) {
    case "sign-in/email":
      return signIn(request);
    case "sign-out":
      return forward(request, "sign-out");
    case "request-password-reset":
      return forward(request, "request-password-reset", await parseBody(request, resetSchema));
    default:
      throw notFound();
  }
});
