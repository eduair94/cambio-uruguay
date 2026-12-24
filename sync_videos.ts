// Scheduled video snapshot (pm2 app `currency-videos`). Reads the public YouTube Atom feed of every
// channel in `classes/videos/channels.ts`, drops the Shorts and the off-topic uploads, classifies
// each survivor by money topic, and writes ONE aggregate document (`videossnapshots`) into the
// NUXT APP's database, which /api/videos serves to /videos-de-economia-uruguay and its per-topic
// pages.
//
// Why a backend cron and not a Nitro task: the app runs as a pm2 cluster of 2, so every
// scheduledTask there fires twice (see classes/cluster.ts and the note in AGENTS.md). This job is
// single-instance by construction.
//
// Never blanks the stored snapshot. Two guards, both of which have a real precedent in this repo:
// an all-empty run is refused outright, and a run that lost more than half its channels — or that
// came back with less than half the videos already serving — is refused too, because a YouTube
// hiccup that leaves three rows standing produces a page that looks alive and is empty.
// `--allow-empty` exists only to seed a brand-new database on purpose.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { VIDEO_CHANNELS } from "./classes/videos/channels";
import { buildVideosSnapshot, REFUSED_RUN_GRACE_MS, snapshotIsEmpty, snapshotIsThin } from "./classes/videos/refresh";
import { saveVideos, storedCapturedAt, storedTiktok, storedVideoCount } from "./classes/videos/store";
import { lastGoodIsRecent } from "./classes/resilience";
import { B2Bucket, fbPhotosB2Config } from "./classes/media/b2";
import { readChannel } from "./classes/tiktok/creator";
import { buildTiktokList, mirrorCoverTo } from "./classes/videos/tiktok";
import { TIKTOK_CHANNELS } from "./classes/videos/tiktokChannels";
import { lazyRelate } from "./classes/videos/related";
import type { VideosSnapshot } from "./classes/videos/types";

/**
 * The TikTok half (classes/videos/tiktok.ts). Its own try: a TikTok outage or a bucket error must
 * never cost the YouTube list its hourly write, so on any failure the stored TikTok list is carried
 * forward as it was.
 */
async function addTiktok(snapshot: VideosSnapshot): Promise<void> {
  const stored = await storedTiktok().catch(() => ({ videos: [], related: {} }));
  try {
    const b2 = fbPhotosB2Config();
    const bucket = b2 ? new B2Bucket(b2) : null;
    const result = await buildTiktokList(TIKTOK_CHANNELS, stored.videos, stored.related, {
      read: handle => readChannel(handle),
      mirrorCover: (videoId, cover) => (bucket ? mirrorCoverTo(bucket, videoId, cover) : Promise.resolve(null)),
      relate: lazyRelate(),
    });
    snapshot.tiktok = result.videos;
    snapshot.tiktokChannels = result.channels;
    snapshot.tiktokRelated = result.memo;
    snapshot.counts.tiktok = result.videos.length;
    const down = result.channels.filter(channel => !channel.ok).map(channel => channel.id);
    console.log(
      `[videos] tiktok: ${result.videos.length} videos de ${result.channels.length - down.length}/${result.channels.length} cuentas` +
        `${result.carried ? " (ninguna contestó: se conserva la lista anterior)" : ""}` +
        `${down.length ? ` · caídas: ${down.join(", ")}` : ""}` +
        ` · con página del sitio: ${result.videos.filter(video => video.relatedPage).length}` +
        `${bucket ? "" : " · sin FB_PHOTOS_B2_*: tarjetas sin portada"}`
    );
  } catch (err) {
    console.warn(`[videos] tiktok falló, se conserva la lista anterior: ${(err as Error).message}`);
    snapshot.tiktok = stored.videos;
    snapshot.tiktokRelated = stored.related;
    snapshot.counts.tiktok = stored.videos.length;
  }
}

/** Never writes. A warning while the stored snapshot is recent, a failure once it is not. */
async function refuse(reason: string): Promise<never> {
  const recent = lastGoodIsRecent(await storedCapturedAt(), REFUSED_RUN_GRACE_MS);
  if (recent) console.warn(`[videos] ${reason} El anterior tiene menos de 8 h.`);
  else console.error(`[videos] ${reason}`);
  process.exit(recent ? 0 : 1);
}

async function main(): Promise<void> {
  if (!appDbConfigured()) {
    console.error(
      "[videos] APP_MONGO_URI is not set — refusing to run. The snapshot lives in the Nuxt app's " +
        "database (copy the value from app/.env's MONGO_URI); writing it to the backend database " +
        "would leave /videos-de-economia-uruguay empty forever with no error anywhere."
    );
    process.exit(1);
  }

  const allowEmpty = process.argv.includes("--allow-empty");

  try {
    const previous = await storedVideoCount();
    const snapshot = await buildVideosSnapshot();
    const { videos, channelsOk, channelsDown, uruguayan } = snapshot.counts;
    console.log(
      `[videos] ${videos} videos de ${channelsOk}/${VIDEO_CHANNELS.length} canales ` +
        `(${uruguayan} uruguayos) · ${channelsDown} canales caídos · antes había ${previous}`
    );

    for (const channel of snapshot.channels) {
      if (!channel.ok) console.warn(`[videos] canal caído: ${channel.id} — ${channel.error}`);
    }

    const topics = Object.entries(snapshot.topicCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([slug, n]) => `${slug} ${n}`)
      .join(" · ");
    if (topics) console.log(`[videos] temas: ${topics}`);

    if (snapshotIsEmpty(snapshot) && !allowEmpty) {
      await refuse(
        "ningún canal devolvió videos publicables; no se pisa el snapshot anterior. " +
          "Usá --allow-empty sólo para sembrar una base nueva."
      );
    }

    if (!allowEmpty && snapshotIsThin(snapshot, previous)) {
      await refuse(
        `corrida flaca (${videos} videos, ${channelsOk}/${channelsOk + channelsDown} ` +
          `canales vivos, antes ${previous}); no se pisa el snapshot anterior.`
      );
    }

    await addTiktok(snapshot);
    await saveVideos(snapshot);
    console.log(`[videos] guardado ${snapshot.capturedAt.toISOString()}`);
    process.exit(0);
  } catch (err) {
    console.error("[videos] falló:", err);
    process.exit(1);
  }
}

void main();
