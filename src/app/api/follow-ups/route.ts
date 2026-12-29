import { listFollowUps } from "@/server/followups/queries";
import { apiRoute } from "@/server/http/route";

export const GET = apiRoute({}, async () => Response.json(await listFollowUps()));
