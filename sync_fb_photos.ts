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
// (queue.ts): an item someone follows (daily), what a visitor opened in the last week, a reserved
// or paused item (every 3 days for its first 30), a listed item the harvest stopped seeing, then the
// small directories, then the rest; a re-read a month later. A sold item is read at most once more, for
// the photos the sold pages show.
//
// Each read records the item's state (live, sold, reserved, paused, removed). When it changes, the rows of
// that item in the directories that keep their rows are marked (or unmarked) at once, so a sold item
// leaves the directory within minutes instead of at the next harvest. A record that is not live is
// kept for good, and a followed one while it is followed; 75 days after it leaves the lists only its
// photos are deleted. A live item no directory publishes any more is deleted whole 14 days after it leaves.
//
// The copy to the bucket runs while the next page loads (it never touches Facebook), and a run that
// stops getting items stops reading and pauses the next ones (ReadBreaker): reading through a soft
// block is what turns it into a checkpoint. «Esta publicación ya no está disponible» is not that: it is
// Facebook saying the advert is gone. It is stored once the same session has served a listing after it
// (the next one read, or a control item), so a block that said it of everything would hide nothing.
//
// --dry-run reads a few pages and prints what it would store, without touching the bucket or Mongo.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { FB_ITEM_URL, FacebookSessionError, connectFacebookBrowser, facebookItemRemovedUrl, readFacebookPage, sleep } from "./classes/facebook/browser";
import { type FacebookItem, facebookItemFromTexts, facebookItemGone } from "./classes/facebook/item";
import { FACEBOOK_SESSION_PAUSE_HOURS, facebookFreeSessionLeft, pauseFacebookInstance, usableFacebookInstances } from "./classes/facebook/instances";
import { contactOf, facebookAdvertUrl } from "./classes/advertcontacts/extract";
import { dropPendingFacebookItem, loadPendingFacebookItems, saveAdvertContacts } from "./classes/advertcontacts/store";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { recordFacebookDates } from "./classes/fbphotos/dates";
import { mirrorPhotos } from "./classes/fbphotos/photos";
import { FB_PHOTOS_PAUSE_HOURS, FB_PHOTOS_REMOVED_PROOF_AFTER, ReadBreaker, SessionProof, controlItems, listedLooksWhole, pausedUntil, pruneTargets, selectTargets, spreadPending } from "./classes/fbphotos/queue";
import {
  deleteDocs, dropPhotos, loadListedItems, loadQueueDocs, loadWatchedItemIds, markListingRows, readRunState, readUpdate, saveRead, saveRunState,
} from "./classes/fbphotos/store";
import type { FacebookItemState } from "./classes/facebook/item";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

/** The exit code: 1 when what was read could not be saved, which nobody saw for a day and a half. */
async function main(): Promise<number> {
  // pm2 restarts (kills) a run still going at the next cron tick, 15 minutes later: everything,
  // the last copy and the prune included, ends by this deadline.
  const deadline = Date.now() + number("FB_PHOTOS_MINUTES", 11) * 60_000;
  const readUntil = deadline - 60_000;
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const config = fbPhotosB2Config();
  if (!config && !dryRun) {
    console.log("[fb-photos] sin FB_PHOTOS_B2_*: no hay dónde guardar las fotos; nada que hacer");
    return 0;
  }
  await appConnection().asPromise();
  const now = new Date();
  const summary = {
    listed: 0, failedSources: [] as string[], targets: 0, read: 0, found: 0, gone: 0, failed: 0,
    removed: 0, removedUnproven: 0, controls: 0, photos: 0, photoFailures: 0, uploadedBytes: 0, replacedRemoved: 0, pruned: 0, photosDropped: 0, sessionLost: false,
    watched: 0, becameUnavailable: { sold: 0, reserved: 0, paused: 0, removed: 0 } as Record<Exclude<FacebookItemState, "live">, number>,
    cameBack: 0, rowsMarked: 0, markFailures: 0, contacts: 0, contactFailures: 0, pendingContacts: 0,
    tripped: false, pausedUntil: null as string | null, note: "",
  };

  const { listed, failedSources } = await loadListedItems(now);
  summary.listed = listed.size;
  summary.failedSources = failedSources;
  const docs = await loadQueueDocs();
  const watched = await loadWatchedItemIds();
  summary.watched = watched.size;
  const state = await readRunState();
  const max = dryRun ? Math.min(5, number("FB_PHOTOS_MAX", 40)) : number("FB_PHOTOS_MAX", 40);
  // A failure to read the pending list only postpones it: the photos do not depend on it.
  const pending = await loadPendingFacebookItems().catch((error): string[] => {
    console.log(`[fb-photos] sin contactos pendientes: ${String((error as Error)?.name || "Error")}`);
    return [];
  });
  summary.pendingContacts = pending.length;
  const targets = spreadPending(selectTargets(listed, docs, now, max, watched), pending, docs, now, max);
  summary.targets = targets.length;
  const paused = dryRun ? null : pausedUntil(state, now);

  // The backup session first: it has spare capacity, and this job opens item pages without the
  // list lock, like the other detail readers.
  const usable = paused ? [] : await usableFacebookInstances();
  const instance = usable.find(candidate => !candidate.primary) ?? usable[0] ?? null;
  const bucket = config ? new B2Bucket(config) : null;
  const sample: unknown[] = [];

  /** The phone the seller wrote, saved before `readUpdate` takes it out of the text (advertcontacts). */
  const storeContact = async (id: string, item: FacebookItem): Promise<void> => {
    if (!item.found) return;
    const advertId = `fb:${id}`;
    const contact = contactOf({
      advertId, source: "facebook", url: facebookAdvertUrl(advertId), texts: [item.title, item.description], observedAt: item.readAt,
    });
    if (contact) summary.contacts += await saveAdvertContacts([contact]);
    if (pending.includes(id)) await dropPendingFacebookItem(id);
  };

  /** Copies one read's photos and saves it. Runs while the next page loads. */
  const store = async (id: string, item: FacebookItem, gone: boolean): Promise<void> => {
    const previous = docs.get(id);
    let stored = null;
    let photosLost = false;
    // The page of a sold advert still shows its photos: copied once, for the sold pages.
    if (item.found && item.photos.length && (!gone || !previous?.photos.length)) {
      if (dryRun || !bucket) {
        sample.push({ id, photos: item.photos.length, condition: item.conditionLabel, description: (item.description ?? "").slice(0, 80) });
      } else {
        const mirrored = await mirrorPhotos(id, item.photos, bucket, previous?.photos ?? []);
        summary.photoFailures += mirrored.failed;
        // A partial copy is kept when it got at least one photo: the quick view is better with
        // three of five than with the card's crop. Nothing copied is a failed read.
        photosLost = !mirrored.photos.length;
        if (mirrored.photos.length) {
          stored = mirrored.photos;
          summary.photos += stored.length;
          const known = new Set((previous?.photos ?? []).map(photo => photo.name));
          summary.uploadedBytes += stored.filter(photo => !known.has(photo.name)).reduce((sum, photo) => sum + photo.bytes, 0);
        }
      }
    }
    if (dryRun) return;
    try {
      await storeContact(id, item);
    } catch {
      summary.contactFailures++;
    }
    const update = readUpdate(
      item,
      stored ?? (item.found && !gone && !item.photos.length ? [] : null),
      { failures: previous?.failures ?? 0, sold: previous?.state === "sold", photosLost },
      now,
    );
    if (update.found === false) summary.failed++;
    // What the document was in when the read moved it, not the run's snapshot: a card reader may have
    // recorded the same state meanwhile, and then there is nothing to mark. A record from before the
    // state existed reads as paused (effectiveState), so a re-read that confirms paused does not mark
    // again; an item never read before was live for the directories.
    const moved = await saveRead(id, update, now);
    await recordFacebookDates([item]);
    if (update.state && moved && update.state !== moved.before) {
      const mark = update.state === "live" ? null : { state: update.state, since: moved.since };
      if (mark) summary.becameUnavailable[mark.state]++;
      else summary.cameBack++;
      try {
        summary.rowsMarked += await markListingRows(id, mark);
      } catch {
        // The record is saved, so the next run of each publisher re-asserts the verdict on its rows.
        summary.markFailures++;
      }
    }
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
  let storeFailed = false;
  if (targets.length && paused) summary.note = "en pausa: Facebook dejó de contestar en una corrida anterior";
  else if (targets.length && !instance) summary.note = "sesión de Facebook no disponible";
  if (targets.length && instance) {
    const gapMs = number("FB_PHOTOS_GAP_MS", 4_000);
    const breaker = new ReadBreaker();
    const browser = await connectFacebookBrowser(instance.cdpUrl);
    let copying: Promise<void> = Promise.resolve();
    const read = async (id: string): Promise<FacebookItem> => {
      const page = await readFacebookPage(browser, FB_ITEM_URL(id));
      return facebookItemFromTexts(id, page.texts, new Date().toISOString(), facebookItemRemovedUrl(page.url));
    };
    // One copy at a time, overlapping the next page load. A failing bucket or database stops
    // the reading: pages read and not stored are Facebook reads spent for nothing.
    const keep = async (id: string, item: FacebookItem): Promise<void> => {
      await copying;
      copying = store(id, item, facebookItemGone(item)).catch(error => {
        storeFailed = true;
        summary.note = `falla al guardar: ${String((error as Error)?.name || "Error")}`;
      });
    };
    /** Adverts Facebook said are gone, waiting for proof that this session still gets listings. */
    let held: FacebookItem[] = [];
    const flushHeld = async (): Promise<void> => {
      summary.removed += held.length;
      for (const item of held) await keep(item.id, item);
      held = [];
    };
    const proof = new SessionProof(controlItems(listed, docs, 6));
    /** Opens items that were live hours ago; one that loads proves the session. */
    const sessionProven = async (): Promise<boolean | null> => {
      const proven = await proof.check(async id => {
        summary.controls++;
        const { found } = await read(id);
        if (!found) await sleep(gapMs);
        return found;
      });
      if (proven) breaker.record({ found: true, gone: false });
      return proven;
    };
    try {
      for (const id of targets) {
        if (storeFailed) break;
        if (Date.now() >= readUntil) {
          summary.note = "presupuesto de tiempo agotado";
          break;
        }
        const item = await read(id);
        summary.read++;
        const gone = facebookItemGone(item);
        if (item.found) summary.found++;
        if (gone) summary.gone++;
        if (item.found) await flushHeld();
        if (item.removed) held.push(item);
        else await keep(id, item);
        if (held.length >= FB_PHOTOS_REMOVED_PROOF_AFTER) {
          const proven = await sessionProven();
          if (proven) await flushHeld();
          else if (proven === null) {
            summary.note = "sin avisos de control para comprobar la sesión: lo retenido se lee en la próxima corrida";
            break;
          } else {
            summary.tripped = true;
            summary.note = "Facebook no mostró tampoco los avisos de control: corrida cortada";
            pauseHours = FB_PHOTOS_PAUSE_HOURS.tripped;
            break;
          }
        }
        if (breaker.record({ found: item.found, gone, removed: item.removed })) {
          summary.tripped = true;
          summary.note = "Facebook dejó de devolver avisos: corrida cortada";
          pauseHours = FB_PHOTOS_PAUSE_HOURS.tripped;
          break;
        }
        await sleep(gapMs);
      }
      if (held.length && !summary.tripped && !storeFailed && (await sessionProven())) await flushHeld();
    } catch (error) {
      if (error instanceof FacebookSessionError) {
        // Every reader of this session stops, not only this one.
        pauseFacebookInstance(instance, FACEBOOK_SESSION_PAUSE_HOURS, error.reason);
        summary.sessionLost = true;
        summary.note = error.message;
        // The next run reads with another account. The job itself waits only when none is left: on
        // 2026-12-30 and 31 one account without Marketplace stopped it for 6 hours at a time.
        if (!(await facebookFreeSessionLeft())) pauseHours = FB_PHOTOS_PAUSE_HOURS.sessionLost;
      } else {
        // Only the error class: messages can name URLs.
        summary.note = `falla del navegador: ${String((error as Error)?.name || "Error")}`;
      }
    } finally {
      // Unproven ones are not stored: the next run reads them again.
      summary.removedUnproven = held.length;
      await copying;
      browser.disconnect();
    }
  }

  if (dryRun) {
    console.log(JSON.stringify({ ...summary, dryRun: true, sample }, null, 2));
    return 0;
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
    const prune = pruneTargets(docs.values(), listed, now, number("FB_PHOTOS_PRUNE_MAX", 500), watched);
    const deleted: string[] = [];
    const dropped: string[] = [];
    // A deleted record and a kept one lose their photos the same way; the kept one is then left with
    // `photos: []`, which takes it out of the next run's prune.
    for (const [ids, done] of [[prune.deleteDoc, deleted], [prune.dropPhotos, dropped]] as const) {
      for (const id of ids) {
        // What the deadline leaves out is pruned on the next run.
        if (Date.now() >= deadline) break;
        for (const photo of docs.get(id)?.photos ?? []) await bucket.remove({ fileName: photo.name, fileId: photo.fileId }).catch(() => undefined);
        done.push(id);
      }
    }
    await deleteDocs(deleted);
    await dropPhotos(dropped);
    summary.pruned = deleted.length;
    summary.photosDropped = dropped.length;
    await saveRunState({ listed: listed.size, at: now.toISOString() });
  }
  console.log(`[fb-photos] ${JSON.stringify(summary)}`);
  // A phone that was not saved is lost: the text is stored without it.
  return storeFailed || summary.contactFailures ? 1 : 0;
}

main()
  .then(code => process.exit(code))
  .catch(error => {
    console.error("[fb-photos] fallo", error instanceof Error ? error.message : error);
    process.exit(1);
  });
