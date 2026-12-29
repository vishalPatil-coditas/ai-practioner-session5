import { z } from "zod";
import { emailSchema, nameSchema, passwordSchema } from "@/lib/validation";
import { getAuth } from "@/server/auth/auth";
import { createInviteToken, setPasswordUrl } from "@/server/auth/links";
import { getDb } from "@/server/db";
import { getEnv, isLocalUrl } from "@/server/env";
import { getMailer } from "@/server/mail/mailer";
import { inviteEmail } from "@/server/mail/templates";
import { lockUserAdmin } from "./service";

const seedSchema = z.object({
  email: emailSchema,
  name: nameSchema,
  // An empty setting in .env counts as missing.
  password: z.preprocess((value) => value || undefined, passwordSchema.optional()),
});

type SeedInput = { email?: string; name?: string; password?: string };

/** Creates the first admin. Does nothing when any admin exists. */
export async function seedFirstAdmin(input: SeedInput): Promise<"created" | "exists"> {
  const { email, name, password } = seedSchema.parse(input);
  if (password && !isLocalUrl(getEnv().APP_URL)) {
    throw new Error("SEED_ADMIN_PASSWORD is for local use only. Leave it out to email an invite.");
  }

  return getDb().$transaction(
    async (tx) => {
      await lockUserAdmin(tx);
      if (await tx.user.count({ where: { role: "admin" } })) return "exists";

      const user = await tx.user.create({ data: { email, name, role: "admin" } });
      if (password) {
        const context = await getAuth().$context;
        await tx.account.create({
          data: {
            userId: user.id,
            accountId: user.id,
            providerId: "credential",
            password: await context.password.hash(password),
          },
        });
      } else {
        // Sent before the commit: if it fails, no admin is left behind and the seed can rerun.
        const token = await createInviteToken(tx, user.id);
        await getMailer().send(inviteEmail(email, "admin", setPasswordUrl(token)));
      }
      return "created";
    },
    { timeout: 60_000 },
  );
}
