// Reads the Facebook groups the `backup-1` session joined (buy/sell, rentals, cars) and keeps their
// posts, classified, in the private APP DB collection `fbgroupposts`, with their photos copied to
// the site's bucket before Facebook's signed URLs expire. It PUBLISHES NOTHING: the directories take
// these posts later, each behind its own switch (FB_GROUPS_RENTALS|AUTOS|RETAIL_ENABLED), after a
// week of measuring (`npm run fb_groups_report`). See docs/app/FB_GRUPOS.md.
//
// --dry-run reads the groups page and two groups and prints what it would store: it reads Mongo (the
// pause, the day's pages, the posts already kept) but writes nothing, and copies no photo.
// With it, --group=<id> reads that group instead, and --dump keeps each group page's raw texts in
// .scratch/fb-groups-dump/ (gitignored): what Facebook sent, to see where a post's missing text went.
import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import path from "path";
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
  const group = /^--group=(\d{6,20})$/.exec(process.argv.find(arg => arg.startsWith("--group=")) ?? "")?.[1];
  const dump = process.argv.includes("--dump");
  if ((group || dump) && !dryRun) throw new Error("--group and --dump only go with --dry-run");
  const dumpDir = path.resolve(".scratch", "fb-groups-dump");
  // A dry run reads the database too (it must not read pages while the job is paused), so it needs it.
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  await appConnection().asPromise();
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
      writeDump: (groupId, texts) => {
        fs.mkdirSync(dumpDir, { recursive: true });
        const file = path.join(dumpDir, `${groupId}-${Date.now()}.json`);
        fs.writeFileSync(file, JSON.stringify(texts));
        console.log(`[fb-groups] crudo de ${groupId}: ${texts.length} textos en ${file}`);
      },
    },
    { dryRun, group, dump },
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
