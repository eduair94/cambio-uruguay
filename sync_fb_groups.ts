// Reads the Facebook groups the `backup-1` session joined (buy/sell, rentals, cars) and keeps their
// posts, classified, in the private APP DB collection `fbgroupposts`, with their photos copied to
// the site's bucket before Facebook's signed URLs expire. It PUBLISHES NOTHING: the directories take
// these posts later, each behind its own switch (FB_GROUPS_RENTALS|AUTOS|RETAIL_ENABLED), after a
// week of measuring (`npm run fb_groups_report`). See docs/app/FB_GRUPOS.md.
//
// --dry-run reads the groups page and two groups and prints what it would store: no Mongo, no bucket.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { connectFacebookBrowser, scrollFacebookList, sleep } from "./classes/facebook/browser";
import { acquireFacebookSeat, pauseFacebookInstance } from "./classes/facebook/instances";
import { mirrorPhotos } from "./classes/fbphotos/photos";
import { FB_GROUPS_INSTANCE, runFbGroups } from "./classes/fbgroups/run";
import * as store from "./classes/fbgroups/store";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { notifyAdmin } from "./classes/notify";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun) {
    if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
    await appConnection().asPromise();
  }
  const config = fbPhotosB2Config();
  if (!config && !dryRun) console.log("[fb-groups] sin FB_PHOTOS_B2_*: los posts se guardan sin fotos");
  const summary = await runFbGroups(
    {
      env: process.env,
      now: () => new Date(),
      sleep,
      random: Math.random,
      log: line => console.log(line),
      acquireSeat: () => acquireFacebookSeat("fb-groups", 10 * 60_000, { only: FB_GROUPS_INSTANCE }),
      connect: cdpUrl => connectFacebookBrowser(cdpUrl),
      scroll: scrollFacebookList,
      store,
      bucket: config && !dryRun ? new B2Bucket(config) : null,
      mirror: mirrorPhotos,
      pauseInstance: pauseFacebookInstance,
      notify: notifyAdmin,
    },
    { dryRun },
  );
  console.log(`[fb-groups] ${JSON.stringify({ ...summary, ...(dryRun ? { dryRun: true } : {}) })}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    // Only the message's first words: a driver error can carry the connection string.
    console.error("[fb-groups] fallo", error instanceof Error ? error.name : "Error");
    process.exit(1);
  });
