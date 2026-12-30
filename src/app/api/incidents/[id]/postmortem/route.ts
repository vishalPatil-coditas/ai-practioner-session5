import { notFound } from "@/server/http/errors";
import { apiRoute } from "@/server/http/route";
import { getPostmortem } from "@/server/postmortem/read";

export const GET = apiRoute<{ id: string }>({}, async ({ params }) => {
  const postmortem = await getPostmortem(params.id);
  if (!postmortem) throw notFound();
  return Response.json(postmortem);
});
