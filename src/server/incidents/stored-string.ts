import { z } from "zod";

/** Refuses U+0000, which PostgreSQL text and jsonb cannot store. */
export const storedString = (missing: string) =>
  z.string(missing).refine((text) => !text.includes("\0"), "Remove the null character.");
