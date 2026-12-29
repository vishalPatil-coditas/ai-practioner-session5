import { z } from "zod";
import { storedString } from "./stored-string";

const severitySchema = z.enum(["SEV1", "SEV2", "SEV3"], "Choose a severity.");
const userIdSchema = storedString("Choose an active member.");
const versionSchema = z.int().positive();
/** Impact and current understanding. Empty is allowed. */
const pictureSchema = storedString("Enter text.").trim().max(5000, "Use at most 5000 characters.");

export const declareSchema = z.object({
  title: storedString("Enter a title.")
    .trim()
    .min(1, "Enter a title.")
    .max(150, "Use at most 150 characters."),
  severity: severitySchema,
  leadId: userIdSchema.optional(),
  isPractice: z.boolean().optional(),
});

/** Exactly one field per request, with the version of that field. */
export const updateSchema = z.union([
  z.strictObject({ severity: severitySchema, version: versionSchema }),
  z.strictObject({ leadId: userIdSchema, version: versionSchema }),
  z.strictObject({ commsOwnerId: userIdSchema.nullable(), version: versionSchema }),
  z.strictObject({ impact: pictureSchema, version: versionSchema }),
  z.strictObject({ understanding: pictureSchema, version: versionSchema }),
]);

export type DeclareInput = z.infer<typeof declareSchema>;
