import { randomUUID } from "node:crypto";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { rateLimited } from "@/server/http/errors";

const WINDOW_MS = 60_000;

type Attempt = { key: string; windowStart: bigint };

/**
 * Counts a sign-in attempt before the password is checked, so parallel guesses cannot pass the
 * limit. `lastRequest` holds the start of the window. Throws 429 when the limit is reached.
 */
export async function reserveSignInAttempt(address: string): Promise<Attempt> {
  const key = `sign-in-failures:${address}`;
  const max = getEnv().SIGNIN_MAX_FAILURES;
  const now = BigInt(Date.now());
  const expired = now - BigInt(WINDOW_MS);

  // One statement, so the row lock makes check and count atomic. No row back means refused.
  const rows = await getDb().$queryRaw<{ windowStart: bigint }[]>`
    INSERT INTO "RateLimit" AS r ("id", "key", "count", "lastRequest")
    VALUES (${randomUUID()}, ${key}, 1, ${now})
    ON CONFLICT ("key") DO UPDATE SET
      "count" = CASE WHEN r."lastRequest" <= ${expired} THEN 1 ELSE r."count" + 1 END,
      "lastRequest" = CASE WHEN r."lastRequest" <= ${expired} THEN ${now} ELSE r."lastRequest" END
    WHERE r."lastRequest" <= ${expired} OR r."count" < ${max}
    RETURNING "lastRequest" AS "windowStart"`;

  const row = rows[0];
  if (!row) throw rateLimited();
  return { key, windowStart: row.windowStart };
}

/** Gives the attempt back after a successful sign-in, unless a new window has started. */
export async function releaseSignInAttempt({ key, windowStart }: Attempt): Promise<void> {
  await getDb().rateLimit.updateMany({
    where: { key, lastRequest: windowStart, count: { gt: 0 } },
    data: { count: { decrement: 1 } },
  });
}
