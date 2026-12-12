// Answers «busco alquiler / auto» posts of the Facebook groups with a link to the directory, filters
// set to what was asked (classes/fbgroups/reply.ts): one comment per run at most, only in groups
// whose rules allow it, ≤ FB_GROUPS_REPLY_MAX_DAY a day. See docs/app/FB_GRUPOS.md, «Respuestas».
//
// --dry-run   reads the rules and types the comment without sending it; stores nothing.
// --force     ignores the hours and the spacing (never the rules, the daily cap or a pause).
// --post=<id> only that post.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { connectFacebookBrowser } from "./classes/facebook/browser";
import { acquireFacebookSeat, pauseFacebookInstance } from "./classes/facebook/instances";
import { commentOnPost, readGroupRules } from "./classes/fbgroups/comment";
import { REPLY_INSTANCE, runReplies } from "./classes/fbgroups/reply";
import { replyStore } from "./classes/fbgroups/replyStore";
import { notifyAdmin } from "./classes/notify";

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  await appConnection().asPromise();
  const postId = /^--post=(\d{6,25})$/.exec(process.argv.find(arg => arg.startsWith("--post=")) ?? "")?.[1];
  const summary = await runReplies(
    {
      env: process.env,
      now: () => new Date(),
      random: Math.random,
      log: line => console.log(line),
      // Short wait: the groups reader holds the seat for a few minutes every two hours.
      acquireSeat: () => acquireFacebookSeat("fb-groups-reply", 2 * 60_000, { only: REPLY_INSTANCE }),
      connect: cdpUrl => connectFacebookBrowser(cdpUrl),
      store: replyStore,
      readRules: readGroupRules,
      comment: commentOnPost,
      pauseInstance: pauseFacebookInstance,
      notify: notifyAdmin,
    },
    { dryRun: process.argv.includes("--dry-run"), force: process.argv.includes("--force"), ...(postId ? { postId } : {}) },
  );
  console.log(`[fb-groups-reply] ${JSON.stringify(summary)}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[fb-groups-reply] fallo", error instanceof Error ? error.name : "Error");
    process.exit(1);
  });
