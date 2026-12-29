import { waitForMail } from "../../tests/helpers/mail";

export { mailText, mailTo, waitForMail } from "../../tests/helpers/mail";

/** The set-password address in the newest of an address's `count` emails. */
export async function linkFromMail(address: string, count = 1): Promise<string> {
  const { token } = await waitForMail(address, count);
  return `/set-password?token=${token}`;
}
