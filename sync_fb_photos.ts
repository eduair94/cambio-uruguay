// Copies the photos of the Facebook Marketplace items the directories publish to the site's own
// bucket, with the seller's description, condition and brand. See docs/app/FB_FOTOS.md.
//
// Why: a search card carries one 261×261 crop and nothing else, so every Facebook listing in the
// quick view showed one blurry photo and no text. The item page has every photo at 960 px plus the
// description, but its photo URLs are signed and expire in about four days, so they are copied to
// `fotos.cambio-uruguay.com` (B2 behind Cloudflare) once and served from there.
//
// One item page per read, on the logged-in profile browser the other Facebook jobs share, so the
// budget is small (FB_PHOTOS_MAX per run, hourly) and the queue goes by usefulness (queue.ts): what a
// visitor opened in the last week, then the small directories, then the rest; a re-read a month
// later. Photos of an item no directory publishes any more are deleted 14 days after it leaves.
//
// --dry-run reads a few pages and prints what it would store, without touching the bucket or Mongo.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { FB_ITEM_URL, FacebookSessionError, connectFacebookBrowser, readFacebookPageTexts, sleep } from "./classes/facebook/browser";
import { facebookItemFromTexts, facebookItemGone } from "./classes/facebook/item";
import { usableFacebookInstances } from "./classes/facebook/instances";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { mirrorPhotos } from "./classes/fbphotos/photos";
import { listedLooksWhole, pruneTargets, selectTargets } from "./classes/fbphotos/queue";
import { deleteDocs, loadListedItems, loadQueueDocs, readListedBefore, readUpdate, saveRead, saveRunState } from "./classes/fbphotos/store";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

async function main(): Promise<void> {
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
    photos: 0, photoFailures: 0, uploadedBytes: 0, replacedRemoved: 0, pruned: 0, sessionLost: false, note: "",
  };

  const { listed, failedSources } = await loadListedItems(now);
  summary.listed = listed.size;
  summary.failedSources = failedSources;
  const docs = await loadQueueDocs();
  const max = dryRun ? Math.min(5, number("FB_PHOTOS_MAX", 40)) : number("FB_PHOTOS_MAX", 40);
  const targets = selectTargets(listed, docs, now, max);
  summary.targets = targets.length;

  // The backup session first: it has spare capacity, and this job opens item pages without the
  // list lock, like the other detail readers.
  const usable = await usableFacebookInstances();
  const instance = usable.find(candidate => !candidate.primary) ?? usable[0] ?? null;
  const bucket = config ? new B2Bucket(config) : null;
  const sample: unknown[] = [];

  if (targets.length && !instance) summary.note = "sesión de Facebook no disponible";
  if (targets.length && instance) {
    const gapMs = number("FB_PHOTOS_GAP_MS", 4_000);
    const deadline = Date.now() + number("FB_PHOTOS_MINUTES", 12) * 60_000;
    const browser = await connectFacebookBrowser(instance.cdpUrl);
    try {
      for (const id of targets) {
        if (Date.now() >= deadline) {
          summary.note = "presupuesto de tiempo agotado";
          break;
        }
        const previous = docs.get(id);
        const texts = await readFacebookPageTexts(browser, FB_ITEM_URL(id));
        const item = facebookItemFromTexts(id, texts, new Date().toISOString());
        summary.read++;
        const gone = facebookItemGone(item);
        if (item.found) summary.found++;
        if (gone) summary.gone++;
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
        if (!dryRun) {
          const update = readUpdate(item, stored ?? (item.found && !gone && !item.photos.length ? [] : null), previous?.failures ?? 0, now);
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
        }
        await sleep(gapMs);
      }
    } catch (error) {
      if (error instanceof FacebookSessionError) {
        summary.sessionLost = true;
        summary.note = error.message;
      } else {
        // Only the error class: messages can name URLs.
        summary.note = `falla del navegador: ${String((error as Error)?.name || "Error")}`;
      }
    } finally {
      browser.disconnect();
    }
  }

  if (dryRun) {
    console.log(JSON.stringify({ ...summary, dryRun: true, sample }, null, 2));
    return;
  }

  // Deleting by absence only when every directory answered and the list did not collapse.
  const before = await readListedBefore();
  if (bucket && !failedSources.length && listedLooksWhole(listed.size, before)) {
    const prune = pruneTargets(docs.values(), listed, now, number("FB_PHOTOS_PRUNE_MAX", 500));
    for (const id of prune) {
      for (const photo of docs.get(id)?.photos ?? []) await bucket.remove({ fileName: photo.name, fileId: photo.fileId }).catch(() => undefined);
    }
    await deleteDocs(prune);
    summary.pruned = prune.length;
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
