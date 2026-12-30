import { getDb } from "@/server/db";

export type Preferences = { statusEmails: boolean };

const preferencesSelect = { statusEmails: true } as const;

export function getPreferences(userId: string): Promise<Preferences> {
  return getDb().user.findUniqueOrThrow({ where: { id: userId }, select: preferencesSelect });
}

/** Pass the signed-in user's own ID: nobody changes another person's preferences. */
export function savePreferences(userId: string, preferences: Preferences): Promise<Preferences> {
  return getDb().user.update({
    where: { id: userId },
    data: preferences,
    select: preferencesSelect,
  });
}
