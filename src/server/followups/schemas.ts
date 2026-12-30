import { z } from "zod";
import { requiredText } from "@/server/incidents/record-schemas";

const LINE_BREAK = /[\n\v\f\r\u0085\u2028\u2029]/;
const DATE_MESSAGE = "Enter a real date as YYYY-MM-DD.";

export const followUpSchema = z.object({
  // It is also an email subject.
  description: requiredText("Describe the follow-up.", 500).refine(
    (text) => !LINE_BREAK.test(text),
    "Use one line.",
  ),
  ownerId: z.string("Choose an active member."),
  // The calendar has a year 0, PostgreSQL does not.
  dueDate: z.iso.date(DATE_MESSAGE).refine((date) => !date.startsWith("0000"), DATE_MESSAGE),
});

export const doneSchema = z.object({
  done: z.literal(true, "A follow-up can only be marked done."),
  version: z.int().positive(),
});
