import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { unauthorized } from "@/server/http/errors";
import { getAuth } from "./auth";
import { hasRole, landingPath, type Role } from "./roles";

export type { Role };
export type CurrentUser = { id: string; name: string; email: string; role: Role };

/** The signed-in user, read from the database every time. Null when deactivated. */
export async function getCurrentUser(requestHeaders: Headers): Promise<CurrentUser | null> {
  const result = await getAuth().api.getSession({
    headers: requestHeaders,
    // Pages cannot set cookies, so only the browser's own call extends the session, which
    // renews the row and the cookie together. See session-refresh.tsx.
    query: { disableRefresh: true },
  });
  if (!result || result.user.banned) return null;
  const { id, name, email, role } = result.user;
  return { id, name, email, role: role as Role };
}

export async function requireUser(requestHeaders: Headers): Promise<CurrentUser> {
  const user = await getCurrentUser(requestHeaders);
  if (!user) throw unauthorized();
  return user;
}

/** The signed-in user of the page being rendered. Shared by the layout and the page. */
export const getPageUser = cache(async () => getCurrentUser(await headers()));

/**
 * Every signed-in page calls this itself: a layout does not run again on client navigation.
 * No session goes to sign-in, a missing role to the landing page.
 */
export async function requirePageUser(
  options: { role?: "member" | "admin"; returnTo?: string } = {},
): Promise<CurrentUser> {
  const user = await getPageUser();
  if (!user) {
    redirect(
      options.returnTo ? `/sign-in?next=${encodeURIComponent(options.returnTo)}` : "/sign-in",
    );
  }
  if (options.role && !hasRole(user, options.role)) redirect(landingPath(user.role));
  return user;
}
