import type { z } from "zod";
import { invalid, tooLarge } from "./errors";

/** Far above the largest the app takes: a postmortem section of 20,000 characters. */
export const MAX_BODY_BYTES = 256 * 1024;

/**
 * PostgreSQL cannot store a null character or half a surrogate pair. Both are invisible, so nobody
 * could find them to fix a refused save: the first is dropped and the second replaced.
 */
export function storableText(text: string): string {
  return text.replaceAll("\0", "").toWellFormed();
}

function storable(_key: string, value: unknown): unknown {
  return typeof value === "string" ? storableText(value) : value;
}

/**
 * Reads the body as text, giving up as soon as it is too large: parsing a few megabytes can take
 * all the memory. A chunked request declares no length, so the bytes are counted too.
 */
async function readBody(request: Request): Promise<string> {
  if (Number(request.headers.get("content-length")) > MAX_BODY_BYTES) throw tooLarge();
  const chunks: Uint8Array[] = [];
  let size = 0;
  // Leaving the loop early cancels the stream.
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) throw tooLarge();
    chunks.push(chunk);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

/** Parses a JSON body. Throws 422 with one message per field. */
export async function parseBody<S extends z.ZodType>(
  request: Request,
  schema: S,
): Promise<z.infer<S>> {
  const text = await readBody(request);
  let body: unknown;
  try {
    body = JSON.parse(text, storable);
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
