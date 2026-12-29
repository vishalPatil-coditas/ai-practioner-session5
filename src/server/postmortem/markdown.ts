/**
 * The export file. All text written by people goes through `escapeBlock`, `escapeLine` or
 * `escapeName`, so none of it is read as Markdown or HTML.
 */
import { describeEntry } from "@/components/timeline/describe-entry";
import { OUTCOME_LABELS, STATUS_LABELS } from "@/lib/current-picture";
import { formatSpan } from "@/lib/duration";
import { FOLLOW_UP_STATE_LABELS, type FollowUpView } from "@/lib/follow-ups";
import { personLabel } from "@/lib/incidents";
import { splitLinks } from "@/lib/links";
import { type PostmortemView, SECTION_LABELS, type SectionField } from "@/lib/postmortem";
import { dateInZone } from "@/server/followups/dates";

const NOT_WRITTEN = "Not written yet.";
const NONE_RECORDED = "None recorded";
const NOT_RESOLVED = "Not resolved";
const SLUG_MAX = 60;

/**
 * Also stops viewers turning a bare address into a link: ours are written in angle brackets.
 * GitHub links an email address through `\\@` and `&#64;`, so an empty comment splits it.
 */
function escapeText(text: string): string {
  return text
    .replace(/[\\`*_[\]#|~$]|:(?=\/\/)/g, "\\$&")
    .replace(/(www)\./gi, "$1\\.")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/(?<=[\w.+:-])@(?=[\w\\-]*\.)/g, "@<!-- -->");
}

const oneLine = (text: string) => text.replace(/\s+/g, " ").trim();
const escapeName = (name: string) => escapeText(oneLine(name));

/** One line of free text. Only http and https addresses become links. */
function escapeLine(line: string): string {
  const text = line.trimStart();
  // Spaces that start a line would make it a code block, or be dropped.
  const indent = line
    .slice(0, line.length - text.length)
    .replaceAll("\t", "    ")
    .replaceAll(" ", "&nbsp;");
  const escaped = splitLinks(text.trimEnd())
    .map((part) => (part.href ? `<${part.href}>` : escapeText(part.text)))
    .join("")
    // What would start a list, a heading underline or a table.
    .replace(/^[-+=:]/, "\\$&")
    .replace(/^(\d+)([.)])/, "$1\\$2");
  return escaped && indent + escaped;
}

/** Free text with its line breaks kept. */
function escapeBlock(text: string): string {
  const lines = text.split(/\r\n|\r|\n/).map(escapeLine);
  // A closing backslash breaks the line; without it the two lines would run together.
  return lines.map((line, i) => (line && lines[i + 1] ? `${line}\\` : line)).join("\n");
}

const written = (text: string) => (text.trim() ? escapeBlock(text) : NOT_WRITTEN);

/** A list entry: what it is on the first line, then the text, both inside the one entry. */
const entry = (heading: string, text: string) =>
  `- ${heading}\\\n${escapeBlock(text).replace(/^(?=.)/gm, "  ")}`;

const list = (entries: string[]) => entries.join("\n") || NONE_RECORDED;

/** Times in the team time zone, such as "2026-03-01 14:32 GMT+5:30". */
function timeFormatter(timeZone: string): (iso: string) => string {
  const format = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    timeZoneName: "short",
  });
  return (iso) => {
    const parts = Object.fromEntries(
      format.formatToParts(new Date(iso)).map(({ type, value }) => [type, value]),
    );
    const { year, month, day, hour, minute, timeZoneName } = parts;
    return `${year}-${month}-${day} ${hour}:${minute} ${timeZoneName}`;
  };
}

/** Plain ASCII whatever the title holds, so it is safe in a header and on any disk. */
export function exportFilename(
  incident: { title: string; declaredAt: string },
  timeZone: string,
): string {
  const slug = incident.title
    .toLowerCase()
    // Splits accents from their letters, so the letters stay.
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-/, "")
    .slice(0, SLUG_MAX)
    .replace(/-$/, "");
  const date = timeFormatter(timeZone)(incident.declaredAt).slice(0, 10);
  return `postmortem-${date}-${slug || "incident"}.md`;
}

export function renderPostmortem(postmortem: PostmortemView, timeZone: string): string {
  const { incident, attempts, actions, statusUpdates, timeline, sections, followUps } = postmortem;
  const time = timeFormatter(timeZone);
  const followUpStatus = ({ state, completedAt }: FollowUpView) =>
    completedAt
      ? `${FOLLOW_UP_STATE_LABELS[state]} ${dateInZone(new Date(completedAt), timeZone)}`
      : FOLLOW_UP_STATE_LABELS[state];
  const { resolvedAt, durationSeconds, commsOwner } = incident;

  const facts = [
    ["Fact", "Value"],
    ["---", "---"],
    ["Severity", incident.severity],
    ["Status", incident.status === "open" ? "Open" : "Resolved"],
    ["Declared", time(incident.declaredAt)],
    ["Resolved", resolvedAt === null ? NOT_RESOLVED : time(resolvedAt)],
    ["Duration", durationSeconds === null ? NOT_RESOLVED : formatSpan(durationSeconds * 1000)],
    ["Lead", escapeName(personLabel(incident.lead))],
    ["Communications owner", commsOwner ? escapeName(personLabel(commsOwner)) : "Unfilled"],
    ["Time zone", timeZone],
  ].map((cells) => `| ${cells.join(" | ")} |`);

  const section = (field: SectionField) => [
    `## ${SECTION_LABELS[field]}`,
    written(sections[field].body),
  ];

  const blocks = [
    `# ${incident.isPractice ? "[PRACTICE] " : ""}${escapeLine(oneLine(incident.title))}`,
    facts.join("\n"),
    ...section("summary"),
    "## Impact",
    written(incident.impact),
    "## Current understanding",
    written(incident.understanding),
    ...section("rootCause"),
    ...section("wentWell"),
    ...section("toImprove"),
    "## Attempted fixes",
    list(
      attempts.map(({ outcome, author, createdAt, description }) =>
        entry(
          `${OUTCOME_LABELS[outcome]} · added ${time(createdAt)} by ${escapeName(author.name)}`,
          description,
        ),
      ),
    ),
    "## Actions",
    list(
      actions.map(({ status, owner, createdBy, createdAt, description }) =>
        entry(
          `${STATUS_LABELS[status]} · owner ${escapeName(personLabel(owner))} · added ${time(createdAt)} by ${escapeName(createdBy.name)}`,
          description,
        ),
      ),
    ),
    "## Status updates",
    list(
      statusUpdates.map(({ createdAt, author, body }) =>
        entry(`${time(createdAt)} · ${escapeName(author.name)}`, body),
      ),
    ),
    "## Timeline",
    list(
      timeline.map((item) =>
        entry(`${time(item.createdAt)} · ${escapeName(item.author.name)}`, describeEntry(item)),
      ),
    ),
    "## Follow-ups",
    list(
      followUps.map((followUp) =>
        entry(
          `${followUpStatus(followUp)} · due ${followUp.dueDate} · owner ${escapeName(personLabel(followUp.owner))}`,
          followUp.description,
        ),
      ),
    ),
  ];
  return `${blocks.join("\n\n")}\n`;
}
