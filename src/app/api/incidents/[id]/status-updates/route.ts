import { after } from "next/server";
import { apiRoute } from "@/server/http/route";
import { parseBody } from "@/server/http/validate";
import { describeError, log } from "@/server/log";
import { sendEmails } from "@/server/mail/send";
import { postStatusUpdate, statusUpdateSchema } from "@/server/status/post-update";

export const POST = apiRoute<{ id: string }>(
  { role: "member" },
  async ({ request, params, user }) => {
    const input = await parseBody(request, statusUpdateSchema);
    const { update, emailIds } = await postStatusUpdate(user, params.id, input);
    // Anything not sent here is left for the job.
    after(() =>
      sendEmails(emailIds).catch((error) =>
        log("error", "Status emails not sent", describeError(error)),
      ),
    );
    return Response.json({ update }, { status: 201 });
  },
);
