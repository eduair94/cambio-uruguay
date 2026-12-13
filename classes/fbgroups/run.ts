// One run of the Facebook groups reader (sync_fb_groups.ts), with everything that touches the
// outside world injected so the run can be tested whole. See docs/app/FB_GRUPOS.md.
//
// It reads only with the `backup-1` session (the one that joined the groups), a few groups per run
// and a capped number of page loads per day, and it stops on the first sign that Facebook is
// throttling the session: a wall pauses that session for every reader for a day; four empty groups in
// a row pause this job for two hours. It stores and classifies; it publishes nothing.
import type { Browser } from "puppeteer-core";
import { FacebookSessionError, type FacebookListScroll, scrollFacebookList } from "../facebook/browser";
import { extractGroupPosts, extractJoinedGroups } from "../facebook/groupPosts";
import type { FacebookSeat } from "../facebook/instances";
import type { B2Bucket } from "../media/b2";
import type { mirrorPhotos } from "../fbphotos/photos";
import { rentalDescription } from "../rentals/details";
import { CLASSIFY_VERSION, classifyPost } from "./classify";
import { authorKey, copyKeys, suspectByPhoto } from "./identity";
import { ReadBreaker, type GroupState, newestPost, pagesLeft, pickGroups, postsPerDay, scrollsFor, uruguayDay } from "./plan";
import type * as Store from "./store";
import { FB_POST_KINDS, FB_POST_KINDS_WITH_PHOTOS, type FbGroupKind, type FbGroupPostDocument, type FbGroupPostRaw, type FbPostKind } from "./types";

export const FB_GROUPS_INSTANCE = "backup-1";
const JOINS_URL = "https://www.facebook.com/groups/joins/";
const groupUrl = (id: string): string => `https://www.facebook.com/groups/${id}/?sorting_setting=CHRONOLOGICAL`;
const WALL_PAUSE_HOURS = 24;
const EMPTY_PAUSE_HOURS = 2;
const MAX_PHOTOS = 6;
const DRY_RUN_GROUPS = 2;
const MAX_FAILED_IN_A_ROW = 3;

type Env = Readonly<Record<string, string | undefined>>;

export interface FbGroupsDeps {
  env: Env;
  now: () => Date;
  sleep: (ms: number) => Promise<void>;
  random: () => number;
  log: (line: string) => void;
  acquireSeat: () => Promise<FacebookSeat | null>;
  connect: (cdpUrl: string) => Promise<Browser>;
  scroll: (browser: Browser, url: string, options: FacebookListScroll) => ReturnType<typeof scrollFacebookList>;
  store: Pick<typeof Store, "loadGroups" | "saveJoinedGroups" | "knownPostIds" | "storedPostIds" | "findCopyOf" | "photoNeighbours" | "upsertPost" | "markGroupRead" | "readMeta" | "saveMeta" | "prunePosts" | "reclassifyPosts">;
  /** Null when the server has no bucket credentials: posts are stored without photos. */
  bucket: Pick<B2Bucket, "put" | "remove"> | null;
  mirror: typeof mirrorPhotos;
  pauseInstance: (instance: FacebookSeat["instance"], hours: number, reason: string) => void;
  notify: (text: string) => Promise<unknown>;
  /** `--dump`: keeps a group page's raw texts (dry run only), to see what the extractor misses. */
  writeDump?: (groupId: string, texts: readonly string[]) => void;
}

export interface FbGroupsOptions {
  dryRun: boolean;
  /** Dry run only: read this group instead of the first two of the groups page. */
  group?: string;
  /** Dry run only: hand each group page's raw texts to `deps.writeDump`. */
  dump?: boolean;
}

export interface FbGroupsSummary {
  groups: number;
  pages: number;
  posts: number;
  newPosts: number;
  copies: number;
  suspects: number;
  byKind: Record<FbPostKind, number>;
  withItemId: number;
  photos: number;
  photoFailures: number;
  pruned: number;
  /** Stored posts whose kind changed because the rules did (CLASSIFY_VERSION). */
  reclassified: number;
  /** Read and not kept: a post older than FB_GROUPS_MAX_AGE_DAYS, and one with nothing in it. */
  skippedOld: number;
  skippedEmpty: number;
  /** Group pages that did not load (a timeout, a closed tab): marked read, the run goes on. */
  groupFailures: number;
  sessionLost: boolean;
  tripped: boolean;
  pausedUntil: string | null;
  note: string | null;
}

const number = (env: Env, name: string, fallback: number): number => {
  const raw = Number(env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};

const hashOf = (name: string): string => name.split("/").pop()!.split(".")[0]!;

export async function runFbGroups(deps: FbGroupsDeps, options: FbGroupsOptions): Promise<FbGroupsSummary> {
  const { env, store } = deps;
  const now = deps.now();
  const summary: FbGroupsSummary = {
    groups: 0, pages: 0, posts: 0, newPosts: 0, copies: 0, suspects: 0,
    byKind: Object.fromEntries(FB_POST_KINDS.map(kind => [kind, 0])) as Record<FbPostKind, number>,
    withItemId: 0, photos: 0, photoFailures: 0, pruned: 0, reclassified: 0, skippedOld: 0, skippedEmpty: 0, groupFailures: 0, sessionLost: false, tripped: false, pausedUntil: null, note: null,
  };
  if (env.FB_GROUPS_ENABLED === "0") return { ...summary, note: "apagado (FB_GROUPS_ENABLED=0)" };

  const dry = options.dryRun;
  // Read in a dry run too (reading writes nothing): a manual dry run must not load Facebook pages
  // while the job is paused or out of pages for the day.
  const meta = await store.readMeta();
  // Rules changed since the stored posts were sorted: sort them again first, so this run already
  // weighs each group by what the current rules find in it. Database only, no page.
  if (!dry && meta?.classifyVersion !== CLASSIFY_VERSION) {
    summary.reclassified = await store.reclassifyPosts(classifyPost);
    await store.saveMeta({ classifyVersion: CLASSIFY_VERSION });
  }
  if (meta?.pausedUntil && Date.parse(meta.pausedUntil) > now.getTime()) return { ...summary, pausedUntil: meta.pausedUntil, note: "en pausa" };
  const maxDay = number(env, "FB_GROUPS_MAX_DAY", 100);
  let budget = pagesLeft(meta, now, maxDay);
  if (budget <= 0) return { ...summary, note: "tope diario de páginas alcanzado" };

  const seat = await deps.acquireSeat();
  if (!seat || !seat.instance) return { ...summary, note: `sesión ${FB_GROUPS_INSTANCE} no disponible u ocupada` };

  const deadline = now.getTime() + number(env, "FB_GROUPS_MINUTES", 25) * 60_000;
  const maxScrolls = number(env, "FB_GROUPS_SCROLLS", 3);
  const maxAgeDays = number(env, "FB_GROUPS_MAX_AGE_DAYS", 30);
  // Groups whose posts are adverts: deeper, so a first read or a busy day brings its backlog.
  const productiveScrolls = number(env, "FB_GROUPS_SCROLLS_USEFUL", 6);
  const adminToken = env.API_ADMIN_TOKEN ?? "";
  if (!adminToken) deps.log("[fb-groups] sin API_ADMIN_TOKEN: no hay huella de autor, así que no se agrupan copias por autor y toda foto repetida queda sospechosa");
  let pauseHours = 0;
  let browser: Browser | null = null;
  // Anything but a wall: the database or the browser failing as a whole. The run still records the
  // pages it spent, then fails, so the job exits 1 and Sentry sees it.
  let failure: unknown = null;
  try {
    browser = await deps.connect(seat.instance.cdpUrl);
    const readPage = async (url: string, readySelector: string, scrolls: number, enough?: (texts: string[]) => boolean): Promise<string[]> => {
      const texts: string[] = [];
      summary.pages++;
      budget--;
      await deps.scroll(browser!, url, {
        onText: text => { texts.push(text); },
        count: () => texts.length,
        maxScrolls: scrolls,
        stagnantRounds: 2,
        deadline,
        readySelector,
        checkBlock: true,
        ...(enough ? { enough: () => enough(texts) } : {}),
      });
      return texts;
    };

    // The session's own groups page, once a day: which groups to read and their names.
    let groups: GroupState[];
    const joinsToday = !!meta?.joinsReadAt && uruguayDay(new Date(meta.joinsReadAt)) === uruguayDay(now);
    if (dry || !joinsToday) {
      const joined = extractJoinedGroups(await readPage(JOINS_URL, "a[href*=\"/groups/\"]", 8));
      if (!dry) {
        await store.saveJoinedGroups(joined, now);
        await store.saveMeta({ joinsReadAt: now.toISOString() });
      }
      groups = dry
        ? joined.map(item => ({ id: item.id, name: item.name, kind: "mixto" as FbGroupKind, lastReadAt: null, postsPerDay: null, newestPostId: null }))
        : await store.loadGroups();
    } else {
      groups = await store.loadGroups();
    }

    const perRun = dry ? DRY_RUN_GROUPS : number(env, "FB_GROUPS_PER_RUN", 12);
    const chosen = dry && options.group ? groups.find(item => item.id === options.group) ?? { id: options.group, name: options.group, kind: "mixto" as FbGroupKind, lastReadAt: null, postsPerDay: null, newestPostId: null } : null;
    const picked = chosen ? [chosen] : pickGroups(groups, now, Math.min(perRun, budget));
    const breaker = new ReadBreaker();
    let failedInARow = 0;
    for (const [index, group] of picked.entries()) {
      if (deps.now().getTime() >= deadline || budget <= 0) break;
      if (index > 0) await deps.sleep(6_000 + deps.random() * 6_000);
      const known = dry ? new Set<string>() : await store.knownPostIds(group.id, 7, now);
      let texts: string[];
      try {
        texts = await readPage(groupUrl(group.id), "[role=\"feed\"]", scrollsFor(group, maxScrolls, productiveScrolls), seen => seen.length > 0 && extractGroupPosts(seen).some(post => known.has(post.postId)));
      } catch (error) {
        if (error instanceof FacebookSessionError) throw error;
        // One page that does not load (a timeout, a closed tab) is that group's, not the run's.
        // Marked read, it waits its turn again instead of heading every run's list forever.
        summary.groupFailures++;
        if (!dry) await store.markGroupRead(group.id, { lastReadAt: now.toISOString() });
        if (++failedInARow >= MAX_FAILED_IN_A_ROW) {
          summary.note = "tres grupos seguidos sin cargar: corrida cortada";
          break;
        }
        continue;
      }
      failedInARow = 0;
      if (dry && options.dump) deps.writeDump?.(group.id, texts);
      const posts = extractGroupPosts(texts);
      summary.groups++;
      summary.posts += posts.length;
      // New for this group (its posting rate) is not new at all: the same post may be stored
      // already from another group, with its photos.
      const stored = dry ? new Set<string>() : await store.storedPostIds(posts.map(post => post.postId));
      let fresh = 0;
      for (const post of posts) {
        const skip = skipReason(post, now, maxAgeDays);
        if (skip === "old") summary.skippedOld++;
        if (skip === "empty") summary.skippedEmpty++;
        if (skip) continue;
        if (!known.has(post.postId)) fresh++;
        const isNew = !stored.has(post.postId);
        if (isNew) summary.newPosts++;
        await keepPost(deps, post, group, isNew, adminToken, now, dry, summary);
      }
      if (!dry) {
        const hours = group.lastReadAt ? (now.getTime() - Date.parse(group.lastReadAt)) / 3_600_000 : 24;
        const newest = newestPost(posts);
        await store.markGroupRead(group.id, {
          lastReadAt: now.toISOString(),
          postsPerDay: postsPerDay(group.postsPerDay, fresh, hours),
          ...(newest ? { newestPostId: newest.postId, newestAt: newest.createdAt } : {}),
        }, fresh);
      }
      if (breaker.record(posts.length)) {
        summary.tripped = true;
        summary.note = "cuatro grupos seguidos sin posts: corrida cortada";
        pauseHours = EMPTY_PAUSE_HOURS;
        break;
      }
    }
  } catch (error) {
    if (error instanceof FacebookSessionError) {
      summary.sessionLost = true;
      summary.note = `Facebook frenó la sesión: ${error.reason}`;
      pauseHours = WALL_PAUSE_HOURS;
      // Every reader of this session stops, not only this one (a dry run read the page too).
      deps.pauseInstance(seat.instance, WALL_PAUSE_HOURS, error.reason);
      // A notice that cannot go out must not cost the pause and the pages below.
      await deps.notify(`Grupos de Facebook: la sesión ${FB_GROUPS_INSTANCE} mostró «${error.reason}». Todos los lectores de esa sesión quedan en pausa ${WALL_PAUSE_HOURS} h.`).catch(() => undefined);
    } else {
      // Only the error class: messages can name URLs.
      summary.note = `falla: ${String((error as Error)?.name || "Error")}`;
      failure = error;
    }
  } finally {
    browser?.disconnect();
    seat.release();
  }

  if (dry) {
    if (failure) throw failure;
    return summary;
  }
  if (pauseHours) summary.pausedUntil = new Date(now.getTime() + pauseHours * 3_600_000).toISOString();
  const sameDay = meta?.day === uruguayDay(now);
  await store.saveMeta({
    day: uruguayDay(now),
    pages: (sameDay ? meta?.pages ?? 0 : 0) + summary.pages,
    ...(summary.pausedUntil ? { pausedUntil: summary.pausedUntil } : {}),
  });
  if (failure) throw failure;
  const pruned = await store.prunePosts(now);
  summary.pruned = pruned.deleted;
  if (deps.bucket) for (const photo of pruned.photos) await deps.bucket.remove({ fileName: photo.name, fileId: photo.fileId }).catch(() => undefined);
  return summary;
}

/**
 * Why a read post is not kept. Measured 2026-12-12 (a dump of a cars group, 10 posts): even asked for
 * CHRONOLOGICAL, a group feed mixes in posts from 2016 and 2024 (adverts dead for years), and the
 * posts with nothing in them are shares of another GROUP (an invite card: no text, photo or price).
 * 83 of the 126 new posts of that day's 19:37 run were one of the two.
 */
export function skipReason(post: FbGroupPostRaw, now: Date, maxAgeDays: number): "old" | "empty" | null {
  const created = post.createdAt ? Date.parse(post.createdAt) : NaN;
  if (Number.isFinite(created) && now.getTime() - created > maxAgeDays * 86_400_000) return "old";
  // A share whose original was deleted keeps only Facebook's own notice as its title.
  const title = post.attachmentTitle && !/contenido no est[aá] disponible|content isn.t available/i.test(post.attachmentTitle) ? post.attachmentTitle.trim() : "";
  const hasSomething = !!(post.text?.trim() || title || post.images.length || post.sale?.priceText || post.marketplaceItemId);
  return hasSomething ? null : "empty";
}

/** Classifies one post, finds whether it repeats another, copies its photos and stores it. */
async function keepPost(
  deps: FbGroupsDeps,
  post: FbGroupPostRaw,
  group: GroupState,
  isNew: boolean,
  adminToken: string,
  now: Date,
  dry: boolean,
  summary: FbGroupsSummary,
): Promise<void> {
  const verdict = classifyPost(post, group.kind);
  summary.byKind[verdict.kind]++;
  if (post.marketplaceItemId) summary.withItemId++;
  const key = authorKey(post.authorId, adminToken);
  const text = rentalDescription(post.text ?? "", 4_000) || null;
  // The attachment's title and place are the author's words too: phones, links and handles go.
  const attachmentTitle = post.attachmentTitle ? rentalDescription(post.attachmentTitle, 300) || null : null;
  const sale = post.sale ? { priceText: post.sale.priceText, location: post.sale.location ? rentalDescription(post.sale.location, 200) || null : null } : null;
  const keys = copyKeys({ authorKey: key, text: text ?? "", attachmentTitle, priceText: post.sale?.priceText ?? null, marketplaceItemId: post.marketplaceItemId });
  if (dry) {
    deps.log(`[fb-groups] ${JSON.stringify({ postId: post.postId, kind: verdict.kind, reason: verdict.reason, item: post.marketplaceItemId, images: post.images.length, text: (text ?? "").slice(0, 80) })}`);
    return;
  }
  const copyOf = isNew ? await deps.store.findCopyOf(keys, post.postId) : null;
  if (copyOf) summary.copies++;
  let photos: FbGroupPostDocument["photos"] = [];
  let suspectOf: string | null = null;
  // Photos only once (a post already stored has them), never for a copy, only for what a directory could publish.
  if (isNew && !copyOf && deps.bucket && FB_POST_KINDS_WITH_PHOTOS.has(verdict.kind) && post.images.length) {
    const mirrored = await deps.mirror(post.postId, post.images.map(uri => ({ uri, width: null, height: null })), deps.bucket, [], fetch, { prefix: "fbg", max: MAX_PHOTOS });
    photos = mirrored.photos;
    summary.photos += photos.length;
    summary.photoFailures += mirrored.failed;
    const hashes = photos.map(photo => hashOf(photo.name));
    suspectOf = suspectByPhoto(hashes, key, (await deps.store.photoNeighbours(hashes)).filter(other => other.postId !== post.postId));
    if (suspectOf) summary.suspects++;
  }
  await deps.store.upsertPost({
    postId: post.postId,
    groupIds: [group.id],
    groupKind: group.kind,
    url: post.url,
    createdAt: post.createdAt,
    firstSeen: now.toISOString(),
    lastSeen: now.toISOString(),
    authorKey: key,
    text,
    attachmentTitle,
    sale,
    marketplaceItemId: post.marketplaceItemId,
    marketplaceItemFrom: post.marketplaceItemFrom,
    itemLinkInText: post.itemLinkInText,
    photos,
    photoHashes: photos.map(photo => hashOf(photo.name)),
    kind: verdict.kind,
    kindReason: verdict.reason,
    category: verdict.category ?? null,
    copyKeys: keys,
    copyOf,
    suspectOf,
  }, now);
}
