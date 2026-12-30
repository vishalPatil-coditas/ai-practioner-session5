import { z } from "zod";
import { storableText } from "@/server/http/validate";
import { severitySchema } from "./schemas";

/**
 * The parameters of `GET /api/incidents` and of the S03 page URL. An omitted one means all. A
 * repeated one arrives as an array, so it is invalid like any other wrong value.
 */
export const listFiltersSchema = z.object({
  q: z
    .string("Enter one search.")
    .transform((text) => storableText(text).trim())
    .pipe(z.string().max(150, "Use at most 150 characters."))
    .transform((text) => text || undefined)
    .optional(),
  status: z.enum(["open", "resolved"], "Choose open or resolved.").optional(),
  severity: severitySchema.optional(),
  practice: z
    .enum(["true", "false"], "Choose real or practice.")
    .transform((value) => value === "true")
    .optional(),
});

export type ListFilters = z.infer<typeof listFiltersSchema>;

type Params = URLSearchParams | Record<string, string | string[] | undefined>;

/**
 * Reads the filters from a query string or from a page's `searchParams`. `filters` holds the valid
 * ones and `fields` a message for each invalid one: the API refuses those, the page ignores them.
 */
export function parseListFilters(params: Params): {
  filters: ListFilters;
  fields: Record<string, string>;
} {
  const values =
    params instanceof URLSearchParams
      ? Object.fromEntries(
          Object.keys(listFiltersSchema.shape).map((name) => {
            const all = params.getAll(name);
            return [name, all.length > 1 ? all : all[0]];
          }),
        )
      : params;
  const result = listFiltersSchema.safeParse(values);
  if (result.success) return { filters: result.data, fields: {} };

  const fields = Object.fromEntries(
    result.error.issues.map((issue) => [String(issue.path[0]), issue.message]),
  );
  const valid = Object.entries(values).filter(([name]) => !Object.hasOwn(fields, name));
  return { filters: listFiltersSchema.parse(Object.fromEntries(valid)), fields };
}
