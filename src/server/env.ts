import { z } from "zod";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

export function isLocalUrl(url: string): boolean {
  return LOCAL_HOSTS.has(new URL(url).hostname);
}

function isTimeZone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}

const schema = z.object({
  NODE_ENV: z.string().default("development"),
  APP_URL: z
    .url({ protocol: /^https?$/, error: "must be an http or https address" })
    .transform((value) => new URL(value).origin),
  BETTER_AUTH_SECRET: z.string().min(32, "must be at least 32 characters"),
  MAIL_TRANSPORT: z.enum(["smtp", "ses"]),
  MAIL_FROM: z.string(),
  SMTP_HOST: z.string().default("127.0.0.1"),
  SMTP_PORT: z.coerce.number().int().positive().default(1025),
  SIGNIN_MAX_FAILURES: z.coerce.number().int().positive().default(5),
  /** Lower-case addresses or `@domain` entries. Empty means no restriction. */
  EMAIL_ALLOWLIST: z
    .string()
    .default("")
    .transform((value) =>
      value
        .split(",")
        .map((entry) => entry.trim().toLowerCase())
        .filter(Boolean),
    ),
  /** Due dates are days in this zone, and times in the postmortem export are shown in it. */
  TEAM_TIME_ZONE: z
    .string()
    .default("UTC")
    .refine(isTimeZone, "must be a time zone such as Asia/Kolkata"),
});

export type Env = z.infer<typeof schema>;

/** Throws with the names of the bad settings, never their values. */
export function parseEnv(source: Record<string, string | undefined>): Env {
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value));
  const result = schema.safeParse(present);
  if (!result.success) {
    const problems = result.error.issues.map(
      (issue) => `${issue.path.join(".")}: ${issue.message}`,
    );
    throw new Error(`Invalid environment. ${problems.join("; ")}`);
  }

  const env = result.data;
  if (
    env.NODE_ENV === "production" &&
    !env.APP_URL.startsWith("https://") &&
    !isLocalUrl(env.APP_URL)
  ) {
    throw new Error("Invalid environment. APP_URL: must use https in production");
  }
  return env;
}

/** Read on use, so builds and imports need no environment variables. */
export function getEnv(): Env {
  return parseEnv(process.env);
}
