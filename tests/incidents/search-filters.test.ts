import { describe, expect, it } from "vitest";
import { parseListFilters } from "@/server/incidents/filters";

const parse = (query: string) => parseListFilters(new URLSearchParams(query));

describe("list filters", () => {
  it("F09-TC07 accepts each valid value", () => {
    expect(parse("q=Checkout&status=open&severity=SEV1&practice=true")).toEqual({
      filters: { q: "Checkout", status: "open", severity: "SEV1", practice: true },
      fields: {},
    });
    expect(parse("status=resolved&practice=false").filters).toEqual({
      status: "resolved",
      practice: false,
    });
    expect(parse("")).toEqual({ filters: {}, fields: {} });
    expect(parse("unknown=1")).toEqual({ filters: {}, fields: {} });
  });

  it("F09-TC07 refuses a value outside the list, and a repeated one", () => {
    for (const [query, name] of [
      ["severity=SEV4", "severity"],
      ["severity=sev1", "severity"],
      ["severity=", "severity"],
      ["status=closed", "status"],
      ["practice=yes", "practice"],
      ["severity=SEV1&severity=SEV2", "severity"],
      ["status=open&status=open", "status"],
      ["practice=true&practice=false", "practice"],
      ["q=a&q=b", "q"],
    ]) {
      const { filters, fields } = parse(query);
      expect(Object.keys(fields), query).toEqual([name]);
      expect(filters, query).toEqual({});
    }
  });

  it("F09-TC07 accepts 150 characters of search and refuses 151", () => {
    const longest = "x".repeat(150);
    expect(parseListFilters({ q: longest })).toEqual({ filters: { q: longest }, fields: {} });
    // Surrounding spaces are not part of the search.
    expect(parseListFilters({ q: `  ${longest}  ` }).filters.q).toBe(longest);
    expect(parseListFilters({ q: `${longest}x` })).toEqual({
      filters: {},
      fields: { q: "Use at most 150 characters." },
    });
  });

  it("keeps the valid filters of a page URL and drops the others", () => {
    expect(parseListFilters({ q: "cart", severity: "SEV4", status: ["open", "resolved"] })).toEqual(
      {
        filters: { q: "cart" },
        fields: { severity: expect.any(String), status: expect.any(String) },
      },
    );
  });

  it("searches only for text the database can hold", () => {
    expect(parseListFilters({ q: "a\u0000b\ud800c" }).filters.q).toBe("ab\ufffdc");
    expect(parseListFilters({ q: " \u0000 " }).filters.q).toBeUndefined();
    expect(Object.keys(parse("status=open%00").fields)).toEqual(["status"]);
  });
});
