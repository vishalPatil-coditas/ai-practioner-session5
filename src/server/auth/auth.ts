import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { admin } from "better-auth/plugins";
import { PASSWORD_MAX, PASSWORD_MIN } from "@/lib/validation";
import { getDb } from "@/server/db";
import { type Env, getEnv } from "@/server/env";
import { describeError, log } from "@/server/log";
import { getMailer } from "@/server/mail/mailer";
import { resetEmail } from "@/server/mail/templates";
import { CLIENT_ADDRESS_HEADER } from "./client-address";
import { RESET_TTL_HOURS, setPasswordUrl } from "./links";
import { activeUserWhere } from "./users";

const DAY_SECONDS = 24 * 60 * 60;

export function createAuth(env: Env) {
  return betterAuth({
    appName: "Incident Response",
    baseURL: env.APP_URL,
    basePath: "/api/auth",
    secret: env.BETTER_AUTH_SECRET,
    telemetry: { enabled: false },
    database: prismaAdapter(getDb(), { provider: "postgresql", transaction: true }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      revokeSessionsOnPasswordReset: true,
      resetPasswordTokenExpiresIn: RESET_TTL_HOURS * 60 * 60,
      // Not awaited: the response time must not show whether the account exists.
      sendResetPassword: async ({ user, token }) => {
        void getMailer()
          .send(resetEmail(user.email, setPasswordUrl(token)))
          .catch((error) => log("error", "Reset email not sent", describeError(error)));
      },
    },
    // Cookie caching stays off, so deactivation and role changes apply on the next request.
    session: {
      expiresIn: 7 * DAY_SECONDS,
      updateAge: DAY_SECONDS,
      cookieCache: { enabled: false },
    },
    verification: { storeIdentifier: "hashed" },
    databaseHooks: {
      verification: {
        create: {
          // Better Auth creates only reset links here. Refusing one also skips its email.
          before: async ({ value }) =>
            (await getDb().user.count({ where: { ...activeUserWhere, id: value } })) > 0
              ? undefined
              : false,
        },
      },
    },
    rateLimit: {
      enabled: true,
      storage: "database",
      // Sign-in has our own limit, which counts failures only. See rate-limit.ts.
      customRules: { "/sign-in/email": false },
    },
    advanced: {
      useSecureCookies: env.APP_URL.startsWith("https://"),
      ipAddress: { ipAddressHeaders: [CLIENT_ADDRESS_HEADER] },
    },
    logger: {
      level: "warn",
      // Extra arguments are dropped because they can hold request data.
      log: (level, message) => log(level === "error" ? "error" : "warn", `Auth: ${message}`),
    },
    plugins: [admin({ defaultRole: "viewer" })],
  });
}

let auth: ReturnType<typeof createAuth> | undefined;

/** Created on first use, so builds and imports need no environment variables. */
export function getAuth(): ReturnType<typeof createAuth> {
  return (auth ??= createAuth(getEnv()));
}
