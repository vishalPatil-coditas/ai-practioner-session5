import { expect, it } from "vitest";
import type { FollowUpView } from "@/lib/follow-ups";
import type { PostmortemView, SectionView } from "@/lib/postmortem";
import { renderPostmortem } from "@/server/postmortem/markdown";

const at = "2027-03-01T10:00:00.000Z";
const ana = { id: "1", name: "Ana" };
const section: SectionView = { body: "", version: 1, updatedAt: at, updatedBy: null };

function exported(followUps: FollowUpView[]): string {
  const view: PostmortemView = {
    incident: {
      id: "i",
      title: "Checkout is failing",
      severity: "SEV2",
      status: "resolved",
      isPractice: false,
      lead: { ...ana, active: true },
      commsOwner: null,
      declaredAt: at,
      resolvedAt: at,
      durationSeconds: 0,
      majorSince: null,
      revision: 2,
      severityVersion: 1,
      leadVersion: 1,
      commsOwnerVersion: 1,
      impact: "",
      understanding: "",
      impactVersion: 1,
      understandingVersion: 1,
    },
    attempts: [],
    actions: [],
    statusUpdates: [],
    timeline: [],
    sections: { summary: section, rootCause: section, wentWell: section, toImprove: section },
    followUps,
  };
  return renderPostmortem(view, "Asia/Kolkata").split("## Follow-ups\n\n")[1]!;
}

const followUp = (overrides: Partial<FollowUpView>): FollowUpView => ({
  id: "f",
  description: "Add an alert",
  owner: { ...ana, active: true },
  dueDate: "2027-03-05",
  completedAt: null,
  state: "open",
  version: 1,
  ...overrides,
});

it("F08-TC18 lists open, overdue and done follow-ups with their dates", () => {
  const block = exported([
    followUp({ state: "overdue", dueDate: "2027-02-01" }),
    followUp({ owner: { id: "2", name: "Bo", active: false } }),
    // Just after midnight on the 3rd for the team, still the 2nd in UTC.
    followUp({ state: "done", completedAt: "2027-03-02T18:30:00.000Z" }),
  ]);

  expect(block).toBe(
    [
      "- Overdue · due 2027-02-01 · owner Ana\\\n  Add an alert",
      "- Open · due 2027-03-05 · owner Bo (deactivated)\\\n  Add an alert",
      "- Done 2027-03-03 · due 2027-03-05 · owner Ana\\\n  Add an alert\n",
    ].join("\n"),
  );
});

it("F08-TC18 keeps Markdown and HTML in the text and names from being read as either", () => {
  const block = exported([
    followUp({
      description: "## <script>x</script> **bold** [a](javascript:alert(1))",
      owner: { id: "1", name: "<b>Ana</b>\n**x**", active: true },
    }),
  ]);

  expect(block).toBe(
    "- Open · due 2027-03-05 · owner &lt;b&gt;Ana&lt;/b&gt; \\*\\*x\\*\\*\\\n" +
      "  \\#\\# &lt;script&gt;x&lt;/script&gt; \\*\\*bold\\*\\* \\[a\\](javascript:alert(1))\n",
  );
});

it("F08-TC18 says none are recorded when there are none", () => {
  expect(exported([])).toBe("None recorded\n");
});
