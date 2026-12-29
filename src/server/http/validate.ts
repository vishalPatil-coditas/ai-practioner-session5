import type { z } from "zod";
import { invalid } from "./errors";

/**
 * PostgreSQL cannot store a null character or half a surrogate pair. Both are invisible, so nobody
 * could find them to fix a refused save: the first is dropped and the second replaced.
 */
function storable(_key: string, value: unknown): unknown {
  return typeof value === "string" ? value.replaceAll("\0", "").toWellFormed() : value;
}

/** Parses a JSON body. Throws 422 with one message per field. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  let body: unknown;
  try {
    body = JSON.parse(await request.text(), storable);
  } catch {
    throw invalid({});
  }

  const result = schema.safeParse(body);
  if (result.success) return result.data;

  const fields: Record<string, string> = {};
  for (const issue of result.error.issues) {
    const field = issue.path[0];
    if (field !== undefined) fields[String(field)] ??= issue.message;
  }
  throw invalid(fields);
}
