import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

// Kept on globalThis so dev hot reload reuses one client and its pool.
const globalForDb = globalThis as typeof globalThis & { prisma?: PrismaClient };

function createClient(): PrismaClient {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw new Error("DATABASE_URL is not set");

  return new PrismaClient({ adapter: new PrismaPg({ connectionString, max: 10 }) });
}

/** Creates the client on first use, so importing this module needs no DATABASE_URL. */
export function getDb(): PrismaClient {
  return (globalForDb.prisma ??= createClient());
}
