import { getEnv } from "@/server/env";
import { createSesMailer } from "./ses";
import { createSmtpMailer } from "./smtp";

export type MailMessage = { to: string; subject: string; text: string };

export interface Mailer {
  send(message: MailMessage): Promise<void>;
}

/** `allowList` holds lower-case addresses or `@domain` entries; an empty one allows everyone. */
export function isAllowedAddress(address: string, allowList: string[]): boolean {
  const lower = address.toLowerCase();
  return (
    allowList.length === 0 ||
    allowList.some((entry) => (entry.startsWith("@") ? lower.endsWith(entry) : lower === entry))
  );
}

/** The only place a transport is chosen. Refuses any address the allow list leaves out. */
export function getMailer(): Mailer {
  const env = getEnv();
  const transport = env.MAIL_TRANSPORT === "ses" ? createSesMailer(env) : createSmtpMailer(env);
  return {
    async send(message) {
      if (!isAllowedAddress(message.to, env.EMAIL_ALLOWLIST)) {
        throw new DOMException("Address is not on the allow list", "AddressNotAllowed");
      }
      await transport.send(message);
    },
  };
}
