import { getDb } from "@/server/db";

export function assertTestDatabase(): void {
  const name = new URL(process.env.DATABASE_URL ?? "").pathname.slice(1);
  if (!name.endsWith("_test")) throw new Error(`Refusing to change "${name}": not a test database`);
}

/** Empties every table except the migration history. */
export async function resetDb(): Promise<void> {
  assertTestDatabase();
  const db = getDb();
  const tables = await db.$queryRaw<{ name: string }[]>`
    SELECT quote_ident(tablename) AS name FROM pg_tables
    WHERE schemaname = 'public' AND tablename <> '_prisma_migrations'`;
  await db.$executeRawUnsafe(`TRUNCATE ${tables.map((table) => table.name).join(", ")} CASCADE`);
}
