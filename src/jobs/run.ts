/** The scheduled job, run every 5 minutes with `npm run job`. */
import { getDb } from "@/server/db";
import { describeError, log } from "@/server/log";
import { oldestUnsentAgeSeconds } from "@/server/mail/outbox";
import { sendEmails } from "@/server/mail/send";
import { checkEnvOrExit } from "@/server/startup";

checkEnvOrExit();

try {
  const counts = await sendEmails();
  log("info", "Job run finished", {
    ...counts,
    oldestUnsentAgeSeconds: await oldestUnsentAgeSeconds(),
  });
  await getDb().$disconnect();
} catch (error) {
  log("error", "Job run failed", describeError(error));
  process.exitCode = 1;
}
// A send that was given up on can leave a socket open, which would keep the task running.
process.exit();
