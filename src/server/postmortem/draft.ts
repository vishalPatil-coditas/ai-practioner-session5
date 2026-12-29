import { PostmortemSectionKey, type Prisma } from "@/generated/prisma/client";

/** Creates the incident's postmortem and its empty sections. One that exists is left as it is. */
export async function createDraftIfMissing(
  tx: Prisma.TransactionClient,
  incidentId: string,
): Promise<void> {
  await tx.postmortem.upsert({
    where: { incidentId },
    update: {},
    create: {
      incidentId,
      sections: { create: Object.values(PostmortemSectionKey).map((key) => ({ key })) },
    },
  });
}
