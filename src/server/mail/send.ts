import type { EmailDelivery } from "@/generated/prisma/client";
import { activeUserWhere } from "@/server/auth/users";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { isReminderWanted } from "@/server/followups/reminders";
import { describeError, log } from "@/server/log";
import { getMailer, isAllowedAddress, type Mailer } from "./mailer";
import { type EmailKind, unsentWhere } from "./outbox";

/** Longer than one send can take, so only a sender that has stopped loses its claim. */
const CLAIM_MS = 2 * 60_000;
const SEND_TIMEOUT_MS = 30_000;

type Recipient = { email: string; statusEmails: boolean };

/** What each kind needs on top of the recipient, practice and address checks. */
const stillWanted: Record<
  EmailKind,
  (delivery: { email: EmailDelivery; user: Recipient }) => boolean | Promise<boolean>
> = {
  status_update: ({ user }) => user.statusEmails,
  follow_up_reminder: ({ email }) => isReminderWanted(email.dedupeKey),
};

export type SendCounts = { sent: number; failed: number; cancelled: number };

/**
 * Sends the unsent emails among `ids`, or all of them, oldest first and one at a time. Safe to
 * run while another sender works on the same rows: each is claimed before it is sent. A failed
 * send is counted and left for the next run; any other failure stops the run.
 */
export async function sendEmails(ids?: string[]): Promise<SendCounts> {
  const pending = await getDb().emailDelivery.findMany({
    // A kind added by a newer release is left for that release.
    where: { ...unsentWhere, kind: { in: Object.keys(stillWanted) }, id: ids && { in: ids } },
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    select: { id: true },
  });
  const mailer = getMailer();
  const counts: SendCounts = { sent: 0, failed: 0, cancelled: 0 };
  for (const { id } of pending) {
    const outcome = await deliver(id, mailer);
    if (outcome) counts[outcome] += 1;
  }
  return counts;
}

/** Null when another sender has the row or has finished with it. */
async function deliver(id: string, mailer: Mailer): Promise<keyof SendCounts | null> {
  const db = getDb();
  const now = new Date();
  const claimedUntil = new Date(now.getTime() + CLAIM_MS);
  // One statement, so that of two senders only one gets the row.
  const [email] = await db.emailDelivery.updateManyAndReturn({
    where: { id, ...unsentWhere, OR: [{ claimedUntil: null }, { claimedUntil: { lte: now } }] },
    data: { claimedUntil, attempts: { increment: 1 } },
  });
  if (!email) return null;
  // Matches nothing once the claim has expired and another sender has taken the row.
  const ourClaim = { id, claimedUntil };

  const to = await addressToSendTo(email);
  if (!to) {
    await db.emailDelivery.updateMany({
      where: ourClaim,
      data: { cancelledAt: new Date(), claimedUntil: null },
    });
    return "cancelled";
  }

  try {
    await withTimeout(mailer.send({ to, subject: email.subject, text: email.body }));
  } catch (error) {
    log("warn", "Email not sent", { deliveryId: id, ...describeError(error) });
    await db.emailDelivery.updateMany({ where: ourClaim, data: { claimedUntil: null } });
    return "failed";
  }
  // Recorded even if the claim has expired: the email has gone.
  await db.emailDelivery.update({
    where: { id },
    data: { sentAt: new Date(), claimedUntil: null },
  });
  return "sent";
}

/** Checked before every send. Null when the email must no longer go. */
async function addressToSendTo(email: EmailDelivery): Promise<string | null> {
  const db = getDb();
  const user = await db.user.findFirst({
    where: { ...activeUserWhere, id: email.userId },
    select: { email: true, statusEmails: true },
  });
  if (!user || !isAllowedAddress(user.email, getEnv().EMAIL_ALLOWLIST)) return null;
  if (await db.incident.count({ where: { id: email.incidentId, isPractice: true } })) return null;
  const wanted = await stillWanted[email.kind as EmailKind]({ email, user });
  return wanted ? user.email : null;
}

/** Stops waiting for a mail server that never finishes. */
async function withTimeout(sending: Promise<void>): Promise<void> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new DOMException("Send timed out", "TimeoutError")),
      SEND_TIMEOUT_MS,
    );
  });
  try {
    await Promise.race([sending, timeout]);
  } finally {
    clearTimeout(timer);
  }
}
