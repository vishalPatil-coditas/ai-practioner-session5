import { getDb } from "@/server/db";
import { seedFirstAdmin } from "@/server/users/seed";

const result = await seedFirstAdmin({
  email: process.env.SEED_ADMIN_EMAIL,
  name: process.env.SEED_ADMIN_NAME,
  password: process.env.SEED_ADMIN_PASSWORD,
});
console.info(result === "created" ? "First admin created." : "An admin exists. Nothing changed.");
await getDb().$disconnect();
