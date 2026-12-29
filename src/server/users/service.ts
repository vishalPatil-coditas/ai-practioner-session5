import { Prisma } from "@/generated/prisma/client";
import { createInviteToken, deleteLinks, setPasswordUrl } from "@/server/auth/links";
import { assertRole, type Role } from "@/server/auth/roles";
import type { CurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { forbidden, invalid, notFound } from "@/server/http/errors";
import { touchIncidentsForDeactivation } from "@/server/incidents/write";
import { describeError, log } from "@/server/log";
import { getMailer } from "@/server/mail/mailer";
import { inviteEmail } from "@/server/mail/templates";
import type { ManagedUser } from "@/lib/users";

type Tx = Prisma.TransactionClient;
type InviteResult = { user: ManagedUser; emailSent: boolean };

const USER_ADMIN_LOCK = 1001;

const managedUserSelect = {
  id: true,
  name: true,
  email: true,
  role: true,
  banned: true,
  accounts: { where: { providerId: "credential", password: { not: null } }, select: { id: true } },
} satisfies Prisma.UserSelect;

type UserRow = Prisma.UserGetPayload<{ select: typeof managedUserSelect }>;

function toManagedUser(row: UserRow, hasLiveLink: boolean): ManagedUser {
  const { id, name, email, role } = row;
  const joined = row.accounts.length > 0;
  const state = row.banned
    ? "deactivated"
    : joined
      ? "active"
      : hasLiveLink
        ? "invited"
        : "invite_expired";
  return { id, name, email, role, state };
}

async function toManagedUsers(db: Tx, rows: UserRow[]): Promise<ManagedUser[]> {
  const pending = rows.filter((row) => row.accounts.length === 0).map((row) => row.id);
  const links = await db.verification.findMany({
    where: { value: { in: pending }, expiresAt: { gt: new Date() } },
    select: { value: true },
  });
  const live = new Set(links.map((link) => link.value));
  return rows.map((row) => toManagedUser(row, live.has(row.id)));
}

/** Serialises user management, so changes made while waiting for the lock are seen. */
export async function lockUserAdmin(tx: Tx): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(${USER_ADMIN_LOCK})`;
}

/**
 * Runs a change with the actor rechecked under the lock. Because an admin cannot change
 * themselves, this also guarantees that one active admin always remains.
 */
function asAdmin<T>(actor: CurrentUser, change: (tx: Tx) => Promise<T>): Promise<T> {
  assertRole(actor, "admin");
  return getDb().$transaction(async (tx) => {
    await lockUserAdmin(tx);
    const stillAdmin = await tx.user.count({
      where: { id: actor.id, role: "admin", banned: false },
    });
    if (!stillAdmin) throw forbidden();
    return change(tx);
  });
}

async function findUser(tx: Tx, id: string): Promise<ManagedUser> {
  const row = await tx.user.findUnique({ where: { id }, select: managedUserSelect });
  if (!row) throw notFound();
  const [user] = await toManagedUsers(tx, [row]);
  return user!;
}

async function sendInvite(user: ManagedUser, token: string): Promise<InviteResult> {
  try {
    await getMailer().send(inviteEmail(user.email, user.role, setPasswordUrl(token)));
    return { user, emailSent: true };
  } catch (error) {
    log("error", "Invite email not sent", { userId: user.id, ...describeError(error) });
    return { user, emailSent: false };
  }
}

export async function listUsers(actor: CurrentUser): Promise<ManagedUser[]> {
  assertRole(actor, "admin");
  const db = getDb();
  const rows = await db.user.findMany({
    select: managedUserSelect,
    orderBy: [{ createdAt: "asc" }, { id: "asc" }],
  });
  return toManagedUsers(db, rows);
}

/** The account is kept if the email fails; the admin can resend it. */
export async function inviteUser(
  actor: CurrentUser,
  input: { email: string; role: "member" | "viewer" },
): Promise<InviteResult> {
  const { user, token } = await asAdmin(actor, async (tx) => {
    if (await tx.user.count({ where: { email: input.email } })) {
      throw invalid({ email: "This address already has an account." });
    }
    const { id } = await tx.user.create({ data: { ...input, name: "" }, select: { id: true } });
    const token = await createInviteToken(tx, id);
    return { user: await findUser(tx, id), token };
  });
  return sendInvite(user, token);
}

export async function resendInvite(actor: CurrentUser, id: string): Promise<InviteResult> {
  const { user, token } = await asAdmin(actor, async (tx) => {
    const { state } = await findUser(tx, id);
    if (state === "active") throw invalid({ resendInvite: "This person has already joined." });
    if (state === "deactivated") throw invalid({ resendInvite: "This user is deactivated." });
    await deleteLinks(tx, id);
    const token = await createInviteToken(tx, id);
    return { user: await findUser(tx, id), token };
  });
  return sendInvite(user, token);
}

export function changeRole(actor: CurrentUser, id: string, role: Role): Promise<ManagedUser> {
  return asAdmin(actor, async (tx) => {
    if (id === actor.id) throw invalid({ role: "You cannot change your own role." });
    await findUser(tx, id);
    await tx.user.update({ where: { id }, data: { role } });
    return findUser(tx, id);
  });
}

/** Also ends the user's sessions and stops their unused links. */
export function deactivateUser(actor: CurrentUser, id: string): Promise<ManagedUser> {
  return asAdmin(actor, async (tx) => {
    if (id === actor.id) throw invalid({ active: "You cannot deactivate yourself." });
    await findUser(tx, id);
    await tx.user.update({ where: { id }, data: { banned: true } });
    await tx.session.deleteMany({ where: { userId: id } });
    await deleteLinks(tx, id);
    await touchIncidentsForDeactivation(tx, id);
    return findUser(tx, id);
  });
}
