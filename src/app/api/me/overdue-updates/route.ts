import { apiRoute } from "@/server/http/route";
import { listOverdueUpdates } from "@/server/status/overdue";

export const GET = apiRoute({}, async ({ user }) =>
  Response.json({ items: await listOverdueUpdates(user) }),
);
