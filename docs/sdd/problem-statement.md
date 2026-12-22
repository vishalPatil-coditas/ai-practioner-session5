# Problem statement: production incident response

## Problem

When production goes down, small and mid-sized engineering teams have no single place to see who is doing what, what is known to be broken and what has been tried. Responders lose time coordinating, stakeholders get late or inconsistent updates, and the record and follow-up actions are pieced together afterwards, if at all.

## Users and stakeholders

Target customer: engineering teams of roughly 10–100 engineers with no dedicated incident tooling or SRE function.

| Who | What they need |
|---|---|
| Incident lead (whoever takes charge) | Declare the incident, get the right people in, assign roles and actions, keep the picture current |
| Responders (engineers) | See impact, current understanding, what has been tried and what they own |
| Internal stakeholders (leadership, support, other teams) | Timely, consistent status without interrupting responders; support relays it to customers |
| Engineering manager | A reliable postmortem and follow-up actions that get finished |

Who decides on adoption and pays is not yet known (see Open questions).

## Current workflow

| Step | Today | Where it hurts |
|---|---|---|
| Raise the alarm | Someone posts in Slack or Teams | Unclear whether it is an incident, how severe, and who leads |
| Coordinate | Ad hoc threads and a video call | People duplicate work or wait; newcomers ask to be caught up |
| Understand the fault | Findings scattered across threads and the call | No shared view of impact, theories and attempted fixes |
| Communicate | Someone writes messages when asked or remembered | Updates are late or contradict each other; responders are interrupted |
| Track actions | Mentioned in chat or on the call | Owners are unclear and items are dropped |
| Document | Postmortem written by hand from memory and scrollback | Slow, incomplete, often skipped; follow-ups are not completed |

## Goals

The targets are the starting bar for the first version. No baseline has been measured.

| ID | Goal | Measure of success |
|---|---|---|
| G1 | Get an incident organised quickly | Lead and key roles assigned within 5 minutes of declaring |
| G2 | Give everyone one shared, current picture of the incident | A person joining late can state the impact, current understanding and owners within 2 minutes without asking a responder |
| G3 | Keep internal stakeholders informed | On major incidents, an update at least every 30 minutes |
| G4 | Keep a complete record and finish the follow-ups | Postmortem draft within 1 day of resolution; 90% of follow-up actions closed by their due date |

## Scope

**In scope (first version)**
- A web app that holds the incident record: declaring, severity, roles, current picture, actions, internal status updates, timeline, postmortem draft and follow-ups.
- Chat and calls stay where they are; people paste links or notes into the app.

**Out of scope (first version)**
- Customer-facing public status page.
- Slack or Teams integration.
- Alerting, paging and on-call scheduling.
- Monitoring or automated diagnosis of the fault.
- Compliance certification.

## Constraints

- A few weeks of build by one person or a small team.
- A web app with minimal integrations.

## Assumptions

- Teams currently coordinate through chat, calls and hand-written postmortems.
- Internal-only status updates are enough for a first version.
- Teams will use a web app alongside their chat tool.

## Risks

| Risk | Effect | Possible mitigation |
|---|---|---|
| Responders do not update a second tool under pressure | The picture goes stale and G2, G3 fail | Make updates take seconds; give the upkeep to one role |
| The product shares the outage it is meant to manage | Unavailable when needed | Host it separately from the customer's production systems |
| Incidents are rare | The tool is unfamiliar when it matters; targets are slow to verify | Very little to learn; support practice incidents |
| Incident notes contain secrets or customer data | Sensitive data exposed | Restrict access to invited users; warn against pasting secrets |
| Established incident tools already cover this | Weak reason to switch | Stay simpler and quicker to adopt than they are |

## Open questions

1. Who is the first real team to try it, and who decides to adopt it?
2. How long do these steps take today (baseline for G1–G4)?
3. ~~Which severity levels apply, and which count as "major" for the 30-minute update rule?~~ Answered: SEV1, SEV2 and SEV3; SEV1 and SEV2 are major.
4. ~~Is the 2-minute catch-up measure for G2 acceptable?~~ Answered: yes.
5. Are there hosting budget or data residency limits? (Retention answered: records are kept indefinitely.)
6. ~~Will the product be offered to several organisations, or run for one team?~~ Answered: one team.
