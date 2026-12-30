import type { CurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import type { DeclareInput } from "@/server/incidents/schemas";
import { declareIncident } from "@/server/incidents/service";

export function createTestIncident(actor: CurrentUser, input: Partial<DeclareInput> = {}) {
  return declareIncident(actor, { title: "Checkout is failing", severity: "SEV3", ...input });
}

/** Resolving is F07, so tests set the columns it will set. */
export async function resolveTestIncident(id: string, resolvedAt = new Date()): Promise<void> {
  await getDb().incident.update({ where: { id }, data: { status: "resolved", resolvedAt } });
}
