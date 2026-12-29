import type { Incident, Prisma } from "@/generated/prisma/client";
import { activeUserWhere } from "@/server/auth/users";
import { getEnv } from "@/server/env";
import { queueEmails } from "./outbox";

type EmailedIncident = Pick<Incident, "id" | "title" | "severity" | "isPractice">;

/** For a value that has one line in an email, such as a subject. */
export function oneLine(text: string): string {
  return text.replace(/\s*[\n\v\f\r\u0085\u2028\u2029]+\s*/g, " ");
}

export function statusUpdateEmail(
  appUrl: string,
  incident: Omit<EmailedIncident, "isPractice">,
  updateText: string,
): { subject: string; body: string } {
  const title = oneLine(incident.title);
  return {
    subject: `[${incident.severity}] ${title}: status update`,
    body: `${incident.severity}: ${title}

${updateText}

Open the incident: ${appUrl}/incidents/${incident.id}
Turn status emails off: ${appUrl}/account
`,
  };
}

/**
 * Queues an update's email for everyone subscribed now, showing the incident as it is now.
 * Practice incidents send none.
 */
export async function queueStatusEmails(
  tx: Prisma.TransactionClient,
  incident: EmailedIncident,
  update: { id: string; body: string },
): Promise<string[]> {
  if (incident.isPractice) return [];
  const subscribers = await tx.user.findMany({
    where: { ...activeUserWhere, statusEmails: true },
    select: { id: true },
  });
  const email = statusUpdateEmail(getEnv().APP_URL, incident, update.body);
  return queueEmails(
    tx,
    subscribers.map(({ id }) => ({
      kind: "status_update",
      dedupeKey: `status:${update.id}:${id}`,
      userId: id,
      incidentId: incident.id,
      ...email,
    })),
  );
}
