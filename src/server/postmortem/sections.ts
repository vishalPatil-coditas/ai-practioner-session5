import { z } from "zod";
import { SECTION_FIELDS, type SectionField, type SectionView } from "@/lib/postmortem";
import type { CurrentUser } from "@/server/auth/session";
import { getDb } from "@/server/db";
import { notFound } from "@/server/http/errors";
import { assertVersion, writeIncident } from "@/server/incidents/write";
import { SECTION_KEYS } from "./keys";
import { sectionSelect, toSectionView } from "./read";

/** Kept as typed, line breaks included. Empty is allowed. */
const body = z.string("Enter text.").max(20_000, "Use at most 20,000 characters.").optional();

/** Exactly one section per request, with the version of that section. */
export const sectionSchema = z
  .strictObject({
    summary: body,
    rootCause: body,
    wentWell: body,
    toImprove: body,
    version: z.int().positive(),
  })
  .transform((input, context) => {
    const [field, ...others] = SECTION_FIELDS.filter((name) => input[name] !== undefined);
    if (!field || others.length > 0) {
      context.addIssue("Send exactly one section.");
      return z.NEVER;
    }
    return { field, body: input[field]!, version: input.version };
  });

/** Allowed whether the incident is resolved or reopened. Not a timeline entry. */
export async function saveSection(
  actor: CurrentUser,
  incidentId: string,
  input: { field: SectionField; body: string; version: number },
): Promise<SectionView> {
  const { field, body, version } = input;
  const key = SECTION_KEYS[field];
  const id = await writeIncident(
    { actor, incidentId, requireOpen: false },
    async ({ tx, noChange }) => {
      const section = await tx.postmortemSection.findFirst({
        where: { key, postmortem: { incidentId } },
      });
      if (!section) throw notFound();
      assertVersion(version, { value: section.body, version: section.version });
      if (body === section.body) {
        noChange();
      } else {
        await tx.postmortemSection.update({
          where: { id: section.id },
          data: { body, version: { increment: 1 }, updatedById: actor.id },
        });
      }
      return section.id;
    },
  );
  const saved = await getDb().postmortemSection.findUniqueOrThrow({
    where: { id },
    select: sectionSelect,
  });
  return toSectionView(saved);
}
