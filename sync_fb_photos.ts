// Copies the photos of the Facebook Marketplace items the directories publish to the site's own
// bucket, with the seller's description, condition and brand. See docs/app/FB_FOTOS.md.
//
// Why: a search card carries one 261×261 crop and nothing else, so every Facebook listing in the
// quick view showed one blurry photo and no text. The item page has every photo at 960 px plus the
// description, but its photo URLs are signed and expire in about four days, so they are copied to
// `fotos.cambio-uruguay.com` (B2 behind Cloudflare) once and served from there.
//
// One item page per read, on the logged-in profile browser the other Facebook jobs share, so the
// budget is small (FB_PHOTOS_MAX per run, every 15 minutes) and the queue goes by usefulness
// (queue.ts): what a visitor opened in the last week, then the small directories, then the rest; a
// re-read a month later. Photos of an item no directory publishes any more are deleted 14 days
// after it leaves. The copy to the bucket runs while the next page loads (it never touches
// Facebook), and a run that stops getting items stops reading and pauses the next ones
// (ReadBreaker): reading through a soft block is what turns it into a checkpoint.
//
// --dry-run reads a few pages and prints what it would store, without touching the bucket or Mongo.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { FB_ITEM_URL, FacebookSessionError, connectFacebookBrowser, readFacebookPageTexts, sleep } from "./classes/facebook/browser";
import { type FacebookItem, facebookItemFromTexts, facebookItemGone } from "./classes/facebook/item";
import { usableFacebookInstances } from "./classes/facebook/instances";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { mirrorPhotos } from "./classes/fbphotos/photos";
import { FB_PHOTOS_PAUSE_HOURS, ReadBreaker, listedLooksWhole, pausedUntil, pruneTargets, selectTargets } from "./classes/fbphotos/queue";
import { deleteDocs, loadListedItems, loadQueueDocs, readRunState, readUpdate, saveRead, saveRunState } from "./classes/fbphotos/store";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

async function main(): Promise<void> {
  // pm2 restarts (kills) a run still going at the next cron tick, 15 minutes later: everything,
  // the last copy and the prune included, ends by this deadline.
  const deadline = Date.now() + number("FB_PHOTOS_MINUTES", 11) * 60_000;
  const readUntil = deadline - 60_000;
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const config = fbPhotosB2Config();
  if (!config && !dryRun) {
    console.log("[fb-photos] sin FB_PHOTOS_B2_*: no hay dónde guardar las fotos; nada que hacer");
    return;
  }
  await appConnection().asPromise();
  const now = new Date();
  const summary = {
    listed: 0, failedSources: [] as string[], targets: 0, read: 0, found: 0, gone: 0, failed: 0,
    photos: 0, photoFailures: 0, uploadedBytes: 0, replacedRemoved: 0, pruned: 0, sessionLost: false,
    tripped: false, pausedUntil: null as string | null, note: "",
  };

  const { listed, failedSources } = await loadListedItems(now);
  summary.listed = listed.size;
  summary.failedSources = failedSources;
  const docs = await loadQueueDocs();
  const state = await readRunState();
  const max = dryRun ? Math.min(5, number("FB_PHOTOS_MAX", 40)) : number("FB_PHOTOS_MAX", 40);
  const targets = selectTargets(listed, docs, now, max);
  summary.targets = targets.length;
  const paused = dryRun ? null : pausedUntil(state, now);

  // The backup session first: it has spare capacity, and this job opens item pages without the
  // list lock, like the other detail readers.
  const usable = paused ? [] : await usableFacebookInstances();
  const instance = usable.find(candidate => !candidate.primary) ?? usable[0] ?? null;
  const bucket = config ? new B2Bucket(config) : null;
  const sample: unknown[] = [];

  /** Copies one read's photos and saves it. Runs while the next page loads. */
  const store = async (id: string, item: FacebookItem, gone: boolean): Promise<void> => {
    const previous = docs.get(id);
    let stored = null;
    if (item.found && !gone && item.photos.length) {
      if (dryRun || !bucket) {
        sample.push({ id, photos: item.photos.length, condition: item.conditionLabel, description: (item.description ?? "").slice(0, 80) });
      } else {
        const mirrored = await mirrorPhotos(id, item.photos, bucket, previous?.photos ?? []);
        summary.photoFailures += mirrored.failed;
        // A partial copy is kept when it got at least one photo: the quick view is better with
        // three of five than with the card's crop. Nothing copied is a failed read.
        if (mirrored.photos.length) {
          stored = mirrored.photos;
          summary.photos += stored.length;
          const known = new Set((previous?.photos ?? []).map(photo => photo.name));
          summary.uploadedBytes += stored.filter(photo => !known.has(photo.name)).reduce((sum, photo) => sum + photo.bytes, 0);
        }
      }
    }
    if (dryRun) return;
    const update = readUpdate(
      item,
      stored ?? (item.found && !gone && !item.photos.length ? [] : null),
      { failures: previous?.failures ?? 0, state: previous?.state ?? null, stateSince: previous?.stateSince ?? null },
      now,
    );
    if (update.found === false) summary.failed++;
    await saveRead(id, update);
    // A re-read that replaced photos frees the old files.
    if (bucket && update.photos) {
      const keep = new Set(update.photos.map(photo => photo.name));
      for (const old of previous?.photos ?? []) {
        if (keep.has(old.name)) continue;
        await bucket.remove({ fileName: old.name, fileId: old.fileId }).catch(() => undefined);
        summary.replacedRemoved++;
      }
    }
  };

  let pauseHours = 0;
  if (targets.length && paused) summary.note = "en pausa: Facebook dejó de contestar en una corrida anterior";
  else if (targets.length && !instance) summary.note = "sesión de Facebook no disponible";
  if (targets.length && instance) {
    const gapMs = number("FB_PHOTOS_GAP_MS", 4_000);
    const breaker = new ReadBreaker();
    const browser = await connectFacebookBrowser(instance.cdpUrl);
    let copying: Promise<void> = Promise.resolve();
    let storeFailed = false;
    try {
      for (const id of targets) {
        if (storeFailed) break;
        if (Date.now() >= readUntil) {
          summary.note = "presupuesto de tiempo agotado";
          break;
        }
        const texts = await readFacebookPageTexts(browser, FB_ITEM_URL(id));
        const item = facebookItemFromTexts(id, texts, new Date().toISOString());
        summary.read++;
        const gone = facebookItemGone(item);
        if (item.found) summary.found++;
        if (gone) summary.gone++;
        // One copy at a time, overlapping the next page load. A failing bucket or database stops
        // the reading: pages read and not stored are Facebook reads spent for nothing.
        await copying;
        copying = store(id, item, gone).catch(error => {
          storeFailed = true;
          summary.note = `falla al guardar: ${String((error as Error)?.name || "Error")}`;
        });
        if (breaker.record({ found: item.found, gone })) {
          summary.tripped = true;
          summary.note = "Facebook dejó de devolver avisos: corrida cortada";
          pauseHours = FB_PHOTOS_PAUSE_HOURS.tripped;
          break;
        }
        await sleep(gapMs);
      }
    } catch (error) {
      if (error instanceof FacebookSessionError) {
        summary.sessionLost = true;
        summary.note = error.message;
        pauseHours = FB_PHOTOS_PAUSE_HOURS.sessionLost;
      } else {
        // Only the error class: messages can name URLs.
        summary.note = `falla del navegador: ${String((error as Error)?.name || "Error")}`;
      }
    } finally {
      await copying;
      browser.disconnect();
    }
  }

  if (dryRun) {
    console.log(JSON.stringify({ ...summary, dryRun: true, sample }, null, 2));
    return;
  }

  if (pauseHours) {
    summary.pausedUntil = new Date(Date.now() + pauseHours * 3_600_000).toISOString();
    await saveRunState({ pausedUntil: summary.pausedUntil });
  } else if (paused) {
    summary.pausedUntil = paused;
  }

  // Deleting by absence only when every directory answered and the list did not collapse.
  const before = typeof state?.listed === "number" ? state.listed : null;
  if (bucket && !failedSources.length && listedLooksWhole(listed.size, before)) {
    const prune = pruneTargets(docs.values(), listed, now, number("FB_PHOTOS_PRUNE_MAX", 500));
    const done: string[] = [];
    // prune.dropPhotos (records kept, only their B2 photos removed) is wired in Task 3.
    for (const id of prune.deleteDoc) {
      // What the deadline leaves out is pruned on the next run.
      if (Date.now() >= deadline) break;
      for (const photo of docs.get(id)?.photos ?? []) await bucket.remove({ fileName: photo.name, fileId: photo.fileId }).catch(() => undefined);
      done.push(id);
    }
    await deleteDocs(done);
    summary.pruned = done.length;
    await saveRunState({ listed: listed.size, at: now.toISOString() });
  }
  console.log(`[fb-photos] ${JSON.stringify(summary)}`);
}

main()
  .then(() => process.exit(0))
  .catch(error => {
    console.error("[fb-photos] fallo", error instanceof Error ? error.message : error);
    process.exit(1);
  });
