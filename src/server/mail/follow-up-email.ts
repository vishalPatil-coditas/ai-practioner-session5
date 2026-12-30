import { oneLine } from "./status-email";

export function followUpEmail(
  appUrl: string,
  followUp: { description: string; dueDate: string },
  incident: { id: string; title: string },
): { subject: string; body: string } {
  return {
    subject: `Follow-up due: ${followUp.description}`,
    body: `Follow-up: ${followUp.description}

Due date: ${followUp.dueDate}
Incident: ${oneLine(incident.title)}

Open the postmortem: ${appUrl}/incidents/${incident.id}/postmortem
`,
  };
}
