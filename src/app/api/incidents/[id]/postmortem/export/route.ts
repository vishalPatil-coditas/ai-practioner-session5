import { getEnv } from "@/server/env";
import { notFound } from "@/server/http/errors";
import { apiRoute } from "@/server/http/route";
import { exportFilename, renderPostmortem } from "@/server/postmortem/markdown";
import { getPostmortem } from "@/server/postmortem/read";

export const GET = apiRoute<{ id: string }>({}, async ({ params }) => {
  const postmortem = await getPostmortem(params.id);
  if (!postmortem) throw notFound();
  const { TEAM_TIME_ZONE } = getEnv();
  const filename = exportFilename(postmortem.incident, TEAM_TIME_ZONE);
  return new Response(renderPostmortem(postmortem, TEAM_TIME_ZONE), {
    headers: {
      "content-type": "text/markdown; charset=utf-8",
      "content-disposition": `attachment; filename="${filename}"`,
    },
  });
});
