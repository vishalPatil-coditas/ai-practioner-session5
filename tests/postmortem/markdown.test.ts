import { describe, expect, it } from "vitest";
import type { PostmortemView, SectionView } from "@/lib/postmortem";
import { exportFilename, renderPostmortem } from "@/server/postmortem/markdown";

const at = "2026-03-01T10:00:00.000Z";
const ana = { id: "1", name: "Ana" };

const section = (body = ""): SectionView => ({ body, version: 1, updatedAt: at, updatedBy: null });

function postmortem(overrides: Partial<PostmortemView["incident"]> = {}): PostmortemView {
  return {
    incident: {
      id: "i",
      title: "Checkout is failing",
      severity: "SEV2",
      status: "resolved",
      isPractice: false,
      lead: { ...ana, active: true },
      commsOwner: null,
      declaredAt: at,
      resolvedAt: "2026-03-01T11:30:00.000Z",
      durationSeconds: 5400,
      majorSince: at,
      revision: 2,
      severityVersion: 1,
      leadVersion: 1,
      commsOwnerVersion: 1,
      impact: "",
      understanding: "",
      impactVersion: 1,
      understandingVersion: 1,
      ...overrides,
    },
    attempts: [],
    actions: [],
    statusUpdates: [],
    timeline: [],
    sections: {
      summary: section(),
      rootCause: section(),
      wentWell: section(),
      toImprove: section(),
    },
    followUps: [],
  };
}

function filled(text: string): PostmortemView {
  const view = postmortem({
    title: text,
    lead: { id: "1", name: text, active: false },
    commsOwner: { id: "2", name: "Bo | Lee", active: true },
    impact: text,
    understanding: text,
  });
  const record = { id: "r", createdAt: at, version: 1 };
  view.attempts = [{ ...record, description: text, outcome: "did_not_work", author: ana }];
  view.actions = [
    {
      ...record,
      description: text,
      status: "todo",
      owner: { ...ana, active: true },
      createdBy: ana,
    },
  ];
  view.statusUpdates = [{ id: "u", body: text, author: ana, createdAt: at }];
  view.timeline = [{ id: "t", type: "note", details: { text }, author: ana, createdAt: at }];
  view.sections = {
    summary: section(text),
    rootCause: section(text),
    wentWell: section(text),
    toImprove: section(text),
  };
  return view;
}

const headings = (markdown: string) => markdown.split("\n").filter((line) => line.startsWith("#"));

const allHeadings = [
  "## Summary",
  "## Impact",
  "## Current understanding",
  "## Root cause",
  "## What went well",
  "## What to improve",
  "## Attempted fixes",
  "## Actions",
  "## Status updates",
  "## Timeline",
  "## Follow-ups",
];

/** The text between two headings. */
const under = (markdown: string, heading: string) =>
  markdown.split(`## ${heading}\n\n`)[1]!.split("\n\n## ")[0]!.trimEnd();

/** The export of one summary, as written under its heading. */
function summaryOf(body: string): string {
  const view = postmortem();
  view.sections.summary = section(body);
  return under(renderPostmortem(view, "UTC"), "Summary");
}

describe("the Markdown export", () => {
  it("F07-TC24 keeps every heading and marks what is empty", () => {
    const markdown = renderPostmortem(postmortem(), "UTC");

    expect(headings(markdown)).toEqual(["# Checkout is failing", ...allHeadings]);
    for (const heading of allHeadings.slice(0, 6)) {
      expect(under(markdown, heading.slice(3))).toBe("Not written yet.");
    }
    for (const heading of allHeadings.slice(6)) {
      expect(under(markdown, heading.slice(3))).toBe("None recorded");
    }
    expect(summaryOf(" \n\t\n ")).toBe("Not written yet.");
  });

  it("F07-TC24 writes the facts in the named time zone", () => {
    const markdown = renderPostmortem(postmortem(), "Asia/Kolkata");

    expect(markdown).toContain(
      [
        "| Fact | Value |",
        "| --- | --- |",
        "| Severity | SEV2 |",
        "| Status | Resolved |",
        "| Declared | 2026-03-01 15:30 GMT+5:30 |",
        "| Resolved | 2026-03-01 17:00 GMT+5:30 |",
        "| Duration | 1 h 30 min |",
        "| Lead | Ana |",
        "| Communications owner | Unfilled |",
        "| Time zone | Asia/Kolkata |",
      ].join("\n"),
    );
  });

  it("F07-TC24 reads Not resolved while the incident is reopened", () => {
    const markdown = renderPostmortem(
      postmortem({ status: "open", resolvedAt: null, durationSeconds: null }),
      "UTC",
    );

    expect(markdown).toContain("| Status | Open |");
    expect(markdown).toContain("| Resolved | Not resolved |");
    expect(markdown).toContain("| Duration | Not resolved |");
  });

  it("F07-TC24 keeps Markdown and HTML in user text from being read as either", () => {
    const hostile = '<script>alert("x")</script> **bold** _it_ `code` [a](javascript:alert(1)) |';
    const markdown = renderPostmortem(filled(hostile), "UTC");

    expect(markdown).not.toContain("<script");
    expect(markdown).toContain(
      '&lt;script&gt;alert("x")&lt;/script&gt; \\*\\*bold\\*\\* \\_it\\_ \\`code\\` \\[a\\](javascript:alert(1)) \\|',
    );
    expect(headings(markdown).slice(1)).toEqual(allHeadings);
    expect(markdown).toContain("| Communications owner | Bo \\| Lee |");
    expect(markdown).toMatch(/\| Lead \| &lt;script&gt;.* \\\| \(deactivated\) \|\n/);
    // Title, lead, impact, understanding, four sections, attempt, action, update and note.
    expect(markdown.match(/&lt;script&gt;/g)).toHaveLength(12);
  });

  it("F07-TC24 escapes the names in every list entry", () => {
    const person = (site: string) => ({ id: "1", name: `<b>${site}</b>\n**x**` });
    const view = filled("x");
    view.attempts[0]!.author = person("attempt");
    view.actions[0]!.createdBy = person("creator");
    view.actions[0]!.owner = { ...person("owner"), active: true };
    view.statusUpdates[0]!.author = person("update");
    view.timeline[0]!.author = person("entry");

    const markdown = renderPostmortem(view, "UTC");

    for (const site of ["attempt", "creator", "owner", "update", "entry"]) {
      expect(markdown).toContain(`&lt;b&gt;${site}&lt;/b&gt; \\*\\*x\\*\\*`);
    }
    expect(markdown).not.toContain("<b>");
    expect(markdown).not.toContain("**");
  });

  it("F07-TC24 ends an address at a control character, so the rest is still escaped", () => {
    for (const control of ["\u0001", "\u0008", "\u000e", "\u001f", "\u007f"]) {
      expect(summaryOf(`https://a_b.example/${control}[x](javascript:alert(1)) <img>`)).toBe(
        `<https://a_b.example/>${control}\\[x\\](javascript:alert(1)) &lt;img&gt;`,
      );
    }
  });

  it("F07-TC24 stops user text from starting a block", () => {
    const lines = ["# one", "- two", "+ three", "1. four", "2) five", "---", "===", ":--", "> six"];

    expect(summaryOf(lines.join("\n\n"))).toBe(
      [
        "\\# one",
        "\\- two",
        "\\+ three",
        "1\\. four",
        "2\\) five",
        "\\---",
        "\\===",
        "\\:--",
        "&gt; six",
      ].join("\n\n"),
    );
    expect(summaryOf("~~~\n```")).toBe("\\~\\~\\~\\\n\\`\\`\\`");
  });

  it("F07-TC24 keeps line breaks and indentation", () => {
    expect(summaryOf("first\r\nsecond\n\n    indented\n\ttabbed")).toBe(
      "first\\\nsecond\n\n&nbsp;&nbsp;&nbsp;&nbsp;indented\\\n&nbsp;&nbsp;&nbsp;&nbsp;tabbed",
    );
  });

  it("F07-TC24 keeps a record of several lines inside its list entry", () => {
    const view = postmortem();
    view.statusUpdates = [{ id: "u", body: "one\n\n## two", author: ana, createdAt: at }];

    expect(under(renderPostmortem(view, "UTC"), "Status updates")).toBe(
      "- 2026-03-01 10:00 UTC · Ana\\\n  one\n\n  \\#\\# two",
    );
  });

  it("F07-TC24 links only http and https addresses", () => {
    expect(summaryOf("See https://example.com/a_b?c=1&d=2.")).toBe(
      "See <https://example.com/a_b?c=1&d=2>.",
    );
    expect(summaryOf("http://example.com")).toBe("<http://example.com>");

    // None of these may become a link, so none is left as a viewer would recognise it.
    expect(summaryOf("ftp://example.com/x")).toBe("ftp\\://example.com/x");
    expect(summaryOf("www.example.com/a_b")).toBe("www\\.example.com/a\\_b");
    expect(summaryOf("12http://example.com")).toBe("12http\\://example.com");
    expect(summaryOf("<ftp://example.com>")).toBe("&lt;ftp\\://example.com&gt;");
    expect(summaryOf("[x](javascript:alert(1))")).toBe("\\[x\\](javascript:alert(1))");
    expect(summaryOf("ops@example.com")).toBe("ops@<!-- -->example.com");
    expect(summaryOf("mailto:a_b@my_host.example")).toBe("mailto:a\\_b@<!-- -->my\\_host.example");
    expect(summaryOf("xmpp:@a.example")).toBe("xmpp:@<!-- -->a.example");
    expect(summaryOf("ask @ana at db@primary")).toBe("ask @ana at db@primary");
  });
});

describe("the export filename", () => {
  const name = (title: string, timeZone = "UTC") =>
    exportFilename({ title, declaredAt: "2026-03-01T22:00:00.000Z" }, timeZone);

  it.each([
    ['Déjà vu: "Zürich"\r\n down', "deja-vu-zurich-down"],
    ["../../etc/passwd;x=1", "etc-passwd-x-1"],
    ["支払いが失敗", "incident"],
    ["---", "incident"],
    [`${"a".repeat(59)} b`, "a".repeat(59)],
    ["a".repeat(150), "a".repeat(60)],
  ])("F07-TC24 is plain ASCII for the title %j", (title, slug) => {
    expect(name(title)).toBe(`postmortem-2026-03-01-${slug}.md`);
  });

  it("F07-TC24 dates the file in the team time zone", () => {
    expect(name("x", "Asia/Kolkata")).toBe("postmortem-2026-03-02-x.md");
  });
});
