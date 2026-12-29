import { z } from "zod";
import { isUnsafeAddress } from "@/lib/links";
import { storedString } from "./stored-string";

const versionSchema = z.int().positive();
const outcomeValue = z.enum(["worked", "did_not_work", "unknown"], "Choose an outcome.");
const statusValue = z.enum(["todo", "in_progress", "done"], "Choose a status.");

const requiredText = (missing: string, max: number) =>
  storedString(missing).trim().min(1, missing).max(max, `Use at most ${max} characters.`);

export const attemptSchema = z.object({
  description: requiredText("Say what was tried.", 500),
  outcome: outcomeValue,
});

export const outcomeSchema = z.object({ outcome: outcomeValue, version: versionSchema });

export const actionSchema = z.object({
  description: requiredText("Describe the action.", 500),
  ownerId: storedString("Choose an active member."),
});

export const statusSchema = z.object({ status: statusValue, version: versionSchema });

export const noteSchema = z.object({
  text: requiredText("Enter a note or link.", 5000).refine(
    (text) => !isUnsafeAddress(text),
    "Only http and https addresses can be added as links.",
  ),
});
