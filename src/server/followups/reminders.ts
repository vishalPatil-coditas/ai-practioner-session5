/** The due-date and day-after emails to the owners of unfinished follow-ups. */
import { activeUserWhere } from "@/server/auth/users";
import { getDb } from "@/server/db";
import { getEnv } from "@/server/env";
import { followUpEmail } from "@/server/mail/follow-up-email";
import { queueEmails } from "@/server/mail/outbox";
import { dateInZone, fromDbDate, previousDay, toDbDate } from "./dates";

/**
 * Queues what is owed today: `due` on the due date, `late` the day after, and nothing for
 * earlier days. Safe to repeat and to run twice at once, because each key is stored only once.
 */
export async function queueFollowUpReminders(now = new Date()): Promise<void> {
  const { APP_URL, TEAM_TIME_ZONE } = getEnv();
  const today = dateInZone(now, TEAM_TIME_ZONE);
  const db = getDb();
  const followUps = await db.followUp.findMany({
    where: {
      completedAt: null,
      dueDate: { in: [toDbDate(today), toDbDate(previousDay(today))] },
      owner: activeUserWhere,
      postmortem: { incident: { isPractice: false } },
    },
    include: { postmortem: { select: { incident: { select: { id: true, title: true } } } } },
  });
  await queueEmails(
    db,
    followUps.map(({ id, description, ownerId, dueDate, postmortem }) => {
      const due = fromDbDate(dueDate);
      return {
        kind: "follow_up_reminder",
        dedupeKey: `followup:${id}:${due === today ? "due" : "late"}:${ownerId}`,
        userId: ownerId,
        incidentId: postmortem.incident.id,
        ...followUpEmail(APP_URL, { description, dueDate: due }, postmortem.incident),
      };
    }),
  );
}

/** False once the follow-up a queued reminder is about has been done. */
export async function isReminderWanted(dedupeKey: string): Promise<boolean> {
  const id = dedupeKey.split(":")[1];
  return (await getDb().followUp.count({ where: { id, completedAt: null } })) > 0;
}
