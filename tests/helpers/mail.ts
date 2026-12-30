const MAILPIT_URL = process.env.MAILPIT_URL ?? "http://127.0.0.1:8025";

type Mail = { ID: string; Subject: string };

/** Emails the mail catcher holds for an address, newest first. Use a unique address per test. */
export async function mailTo(address: string): Promise<Mail[]> {
  const query = encodeURIComponent(`to:"${address}"`);
  const response = await fetch(`${MAILPIT_URL}/api/v1/search?query=${query}`);
  if (!response.ok) throw new Error(`Mail catcher answered ${response.status}`);
  return ((await response.json()) as { messages: Mail[] }).messages;
}

export async function mailText(id: string): Promise<string> {
  const response = await fetch(`${MAILPIT_URL}/api/v1/message/${id}`);
  return ((await response.json()) as { Text: string }).Text;
}

/** Waits until an address has `count` emails and returns the newest one's subject, text and token. */
export async function waitForMail(address: string, count = 1) {
  const deadline = Date.now() + 5_000;
  for (;;) {
    const mails = await mailTo(address);
    if (mails.length >= count) {
      const text = await mailText(mails[0]!.ID);
      const token = /set-password\?token=([\w-]+)/.exec(text)?.[1] ?? "";
      return { subject: mails[0]!.Subject, text, token };
    }
    if (Date.now() > deadline) throw new Error(`Expected ${count} emails to ${address}`);
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
}
