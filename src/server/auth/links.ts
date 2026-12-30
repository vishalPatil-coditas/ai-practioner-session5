import { createHash, randomBytes } from "node:crypto";
import type { Prisma } from "@/generated/prisma/client";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";

export const INVITE_TTL_HOURS = 72;
export const RESET_TTL_HOURS = 1;

const HOUR_MS = 60 * 60 * 1000;

/**
 * The key Better Auth stores for a reset token when `storeIdentifier` is "hashed". Invites use
 * the same format, so its reset endpoint accepts them. Covered by F01-TC03.
 */
function tokenKey(token: string): string {
  return createHash("sha256").update(`reset-password:${token}`).digest("base64url");
}

export function setPasswordUrl(token: string): string {
  return `${getEnv().APP_URL}/set-password?token=${encodeURIComponent(token)}`;
}

/** Stores a set-password link for an invited user and returns its token. */
export async function createInviteToken(
  db: Prisma.TransactionClient,
  userId: string,
): Promise<string> {
  const token = randomBytes(24).toString("base64url");
  await db.verification.create({
    data: {
      identifier: tokenKey(token),
      value: userId,
      expiresAt: new Date(Date.now() + INVITE_TTL_HOURS * HOUR_MS),
    },
  });
  return token;
}

/** Stops every unused invite and reset link of a user. */
export async function deleteLinks(db: Prisma.TransactionClient, userId: string): Promise<void> {
  await db.verification.deleteMany({ where: { value: userId } });
}

/** The user a link belongs to, or null if it is used, expired, unknown or the user is deactivated. */
export async function findLinkUser(token: string): Promise<{ id: string; name: string } | null> {
  const db = getDb();
  const link = await db.verification.findFirst({
    where: { identifier: tokenKey(token), expiresAt: { gt: new Date() } },
  });
  if (!link) return null;
  return db.user.findFirst({
    where: { id: link.value, banned: false },
    select: { id: true, name: true },
  });
}
