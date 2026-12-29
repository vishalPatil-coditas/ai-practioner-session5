import { randomUUID } from "node:crypto";
import { getAuth } from "@/server/auth/auth";
import { createInviteToken } from "@/server/auth/links";
import type { CurrentUser, Role } from "@/server/auth/session";
import { getDb } from "@/server/db";

export const TEST_PASSWORD = "correct horse battery";

type State = "active" | "invited" | "deactivated";

export const uniqueEmail = (label = "user") => `${label}-${randomUUID()}@example.com`;

let passwordHash: Promise<string> | undefined;

async function hashTestPassword(): Promise<string> {
  const context = await getAuth().$context;
  return context.password.hash(TEST_PASSWORD);
}

/** Creates a user. An active one is signed in: send `cookie` with a request. */
export async function createTestUser({
  role = "member",
  state = "active",
}: { role?: Role; state?: State } = {}): Promise<{ user: CurrentUser; cookie: string }> {
  const db = getDb();
  const email = uniqueEmail(role);
  const name = state === "invited" ? "" : `Test ${role}`;
  const { id } = await db.user.create({
    data: { email, name, role, banned: state === "deactivated" },
  });

  if (state === "invited") {
    await createInviteToken(db, id);
  } else {
    const password = await (passwordHash ??= hashTestPassword());
    await db.account.create({
      data: { userId: id, accountId: id, providerId: "credential", password },
    });
  }

  const cookie = state === "active" ? await signInCookie(email) : "";
  return { user: { id, name, email, role }, cookie };
}

/** Signs in without the sign-in route and its limit, and returns the session cookie. */
export async function signInCookie(email: string, password = TEST_PASSWORD): Promise<string> {
  const response = await getAuth().api.signInEmail({
    body: { email, password },
    asResponse: true,
  });
  if (!response.ok) throw new Error(`Test sign-in failed: ${response.status}`);
  return cookieFrom(response);
}

export function cookieFrom(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(";")[0])
    .join("; ");
}
