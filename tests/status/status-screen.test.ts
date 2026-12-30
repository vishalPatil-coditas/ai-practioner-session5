import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { StatusLists } from "@/app/(app)/status/status-lists";
import { StatusUpdateList } from "@/components/status/status-update-list";
import type { StatusUpdateView } from "@/lib/status";
import { resetDb } from "../helpers/db";

const update = (id: string, body: string): StatusUpdateView => ({
  id,
  body,
  author: { id: "u1", name: "Ada" },
  createdAt: "2026-05-01T10:00:00.000Z",
});

const list = (updates: StatusUpdateView[]) =>
  renderToStaticMarkup(createElement(StatusUpdateList, { updates, emptyText: "None recorded" }));

describe("status screens", () => {
  it("each status list says so when it is empty", async () => {
    await resetDb();

    const html = renderToStaticMarkup(await StatusLists());

    expect(html).toContain("No open incidents.");
    expect(html).toContain("No incidents resolved in the last 7 days.");
  });

  it("lists updates as given, with their authors, or the empty text", () => {
    const html = list([update("2", "Second"), update("1", "First")]);

    expect(html.indexOf("Second")).toBeLessThan(html.indexOf("First"));
    expect(html.match(/Ada/g)).toHaveLength(2);
    expect(html).not.toContain("None recorded");
    expect(list([])).toContain("None recorded");
  });

  it("escapes an update and links only its web addresses", () => {
    const html = list([
      update("1", '<img src="x"> javascript:alert(1) then https://example.com/a.'),
    ]);

    expect(html).not.toContain("<img");
    expect(html).toContain("&lt;img");
    expect(html.match(/<a /g)).toHaveLength(1);
    expect(html).toContain('href="https://example.com/a"');
    expect(html).toContain('rel="noopener noreferrer"');
  });
});
