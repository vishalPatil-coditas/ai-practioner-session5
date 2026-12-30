import { apiRoute } from "@/server/http/route";
import { getListToken } from "@/server/incidents/revision";

export const GET = apiRoute({}, async () => Response.json({ token: await getListToken() }));
