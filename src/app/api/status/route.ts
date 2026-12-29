import { apiRoute } from "@/server/http/route";
import { getStatusPage } from "@/server/status/status-page";

export const GET = apiRoute({}, async () => Response.json(await getStatusPage()));
