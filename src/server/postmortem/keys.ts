import type { PostmortemSectionKey } from "@/generated/prisma/client";
import type { SectionField } from "@/lib/postmortem";

/** How the API's section names are stored. */
export const SECTION_KEYS: Record<SectionField, PostmortemSectionKey> = {
  summary: "summary",
  rootCause: "root_cause",
  wentWell: "went_well",
  toImprove: "to_improve",
};
