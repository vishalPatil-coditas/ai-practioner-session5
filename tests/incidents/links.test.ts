import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Timeline } from "@/components/timeline/timeline";
import { isUnsafeAddress, isWebAddress, splitLinks } from "@/lib/links";
import { noteSchema } from "@/server/incidents/record-schemas";

const links = (text: string) => splitLinks(text).flatMap((part) => part.href ?? []);
const accepted = (text: string) => noteSchema.safeParse({ text }).success;

describe("addresses in notes", () => {
  it("F04-TC15 links http and https addresses, alone and in a sentence", () => {
    for (const address of ["http://example.com", "HTTPS://example.com/a?b=1&c=2#d"]) {
      expect(accepted(address)).toBe(true);
      expect(isWebAddress(address)).toBe(true);
      expect(splitLinks(address)).toEqual([{ text: address, href: address }]);
    }
    expect(splitLinks("See https://example.com/a, then http://example.org.")).toEqual([
      { text: "See " },
      { text: "https://example.com/a", href: "https://example.com/a" },
      { text: ", then " },
      { text: "http://example.org", href: "http://example.org" },
      { text: "." },
    ]);
    expect(links("(https://example.com/x_(y))")).toEqual(["https://example.com/x_(y)"]);
    expect(isWebAddress("See https://example.com")).toBe(false);
  });

  it("F04-TC15 leaves the brackets, quotes and ellipsis around an address out of it", () => {
    const address = "https://example.com/a";
    for (const [before, after] of [
      ["[", "]"],
      ["{", "}"],
      ["\u201c", "\u201d"],
      ["\u2018", "\u2019"],
      ["\u00ab", "\u00bb"],
      ["see ", "\u2026"],
      ["([", "]).\u201d"],
    ]) {
      expect(splitLinks(`${before}${address}${after}`)).toEqual([
        { text: before },
        { text: address, href: address },
        { text: after },
      ]);
    }
    for (const own of [
      "http://[::1]",
      "https://example.com/a?id[]=1&x[y]",
      "https://example.com/{id}",
    ]) {
      expect(links(`[${own}]`)).toEqual([own]);
    }
  });

  it("F04-TC15 refuses a bare unsafe address and never links one", () => {
    for (const address of [
      "javascript:alert(1)",
      "JavaScript:alert(1)",
      "data:text/html,hi",
      "vbscript:msgbox",
      "file:///etc/hosts",
      "ftp://example.com/file",
    ]) {
      expect(isUnsafeAddress(address)).toBe(true);
      expect(accepted(address)).toBe(false);
      expect(links(address)).toEqual([]);

      const sentence = `Do not open ${address} today`;
      expect(accepted(sentence)).toBe(true);
      expect(isWebAddress(sentence)).toBe(false);
      expect(links(sentence)).toEqual([]);
    }
  });

  it("F04-TC15 keeps other text as a plain note", () => {
    for (const text of ["error:timeout", "http:", "http://", "xhttps://example.com"]) {
      expect(isWebAddress(text)).toBe(false);
      expect(links(text)).toEqual([]);
    }
    expect(accepted("error:timeout")).toBe(true);
    expect(splitLinks("error:timeout")).toEqual([{ text: "error:timeout" }]);
  });

  it("F04-TC15 shows markup as text", () => {
    const text = "<script>alert(1)</script>";
    expect(accepted(text)).toBe(true);
    const html = renderToStaticMarkup(
      createElement(Timeline, {
        entries: [
          {
            id: "entry",
            type: "note",
            details: { text },
            author: { id: "a", name: "A" },
            createdAt: "2026-01-01T10:00:00.000Z",
          },
        ],
      }),
    );
    expect(html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
    expect(html).not.toContain("<script>");
  });
});
