import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { REACTION_CHANNELS } from "../../classes/rentalreactions/channels";
import type { ChannelVideo } from "../../classes/rentalreactions/embed";
import { runReactions, type ReactionDeps } from "../../classes/rentalreactions/run";
import { isDue, MAX_FAILURES, type VideoDoc, type VideoState } from "../../classes/rentalreactions/store";
import { DEFAULT_LAYOUT } from "../../classes/rentalreactions/video";

const ROOT = path.join(__dirname, "..", "..");
const NOW = new Date("2026-12-01T22:27:00Z");

const video = (id: string, caption: string): ChannelVideo => ({
  id,
  url: `https://www.tiktok.com/@bigchoripanesa/video/${id}`,
  caption,
  createTime: Math.floor(Number(id) / 4_294_967_296),
  playAddr: "https://v77.tiktokcdn.com/v.mp4",
  cover: null,
  plays: null,
});

const VIDEOS = [
  video("7714076339426331911", "🏠 NUEVO SEGMENTO: ALQUILERES QUE SÍ | PARTE 1 ✨"),
  video("7712222094121094421", "🏠 SEGMENTO SUFRIMIENTO COLECTIVO: ALQUILERES EN MONTEVIDEO | PARTE 8 💀"),
  video("7706693608862158101", "Si ponemos todos $1 capaz llegamos 👀"),
];

const LISTING = {
  firstSheet: 0, firstCell: 0, lastSheet: 1, lastCell: 0, overlayText: "CENTRO / 1 DORM", neighborhood: "Centro", bedrooms: 1,
  price: 21000, commonExpenses: 3500, currency: "UYU", listingText: "Uruguay y Ejido", propertyCells: [{ sheet: 0, cell: 2 }],
};

function harness(over: Partial<ReactionDeps> = {}, states = new Map<string, VideoState>()) {
  const saved: VideoDoc[] = [];
  const failed: string[] = [];
  const compared: string[] = [];
  const confirmedKeys: string[] = [];
  const keyOf = (photos: Array<{ data: Buffer }>) => photos[0]!.data.toString();
  const deps: ReactionDeps = {
    readChannel: async () => ({ videos: VIDEOS, nickname: "Camilanesas", failure: null }),
    loadStates: async () => states,
    withVideo: async (_video, work) => work({ durationSec: 150, sheets: [Buffer.from("a"), Buffer.from("b")], frame: async () => Buffer.from("f") }),
    read: async () => ({ raw: { listings: [LISTING] }, model: "claude-haiku-5-5", costUsd: 0.006 }),
    findRows: async () => [
      { key: "montevideo-centro-gratht", neighborhood: "Centro", title: "Centro, Uruguay Y Ejido", offers: [{ listingId: "mercadolibre:MLU1", commonExpenses: 3500, image: "https://img/1.jpg" }] },
      { key: "montevideo-cordon-uruguay", neighborhood: "Cordón", title: "Uruguay 1364", offers: [{ listingId: "mercadolibre:MLU2", commonExpenses: 3500, image: "https://img/2.jpg" }] },
    ],
    photosOf: async candidate => [{ data: Buffer.from(candidate.key), mimeType: "image/jpeg" }],
    // Haiku: el bueno «mismo», el vecino «no_se» (los dos van a confirmar).
    screen: async (_frames, photos) => {
      compared.push(keyOf(photos));
      return { verdict: keyOf(photos) === "montevideo-centro-gratht" ? "mismo" : "no_se", reason: "", costUsd: 0.002 };
    },
    // Sonnet: sólo el bueno vincula.
    confirm: async (_frames, photos) => {
      confirmedKeys.push(keyOf(photos));
      return { ok: keyOf(photos) === "montevideo-centro-gratht", reason: "la misma mesada de granito rojo; el mismo botellero", costUsd: 0.015 };
    },
    saveVideo: async doc => void saved.push(doc),
    saveFailure: async (id, _video, _channel, failure) => void failed.push(`${id}: ${failure}`),
    log: () => undefined,
    ...over,
  };
  return { deps, saved, failed, compared, confirmedKeys };
}

// Un solo canal: el lector falso devuelve los mismos videos para cualquier usuario.
const options = { channels: REACTION_CHANNELS.filter(channel => channel.id === "camilanesas"), now: NOW, layout: DEFAULT_LAYOUT, maxVideos: 5, budgetUsd: 1, perVideoUsd: 0.1 };

describe("runReactions", () => {
  it("reads only the rental segment, oldest first, and links only what the photos confirm", async () => {
    const { deps, saved, compared } = harness();
    const summary = await runReactions(options, deps);
    expect(saved.map(doc => doc.videoId)).toEqual(["7712222094121094421", "7714076339426331911"]);
    expect(compared).toEqual(["montevideo-centro-gratht", "montevideo-cordon-uruguay", "montevideo-centro-gratht", "montevideo-cordon-uruguay"]);
    expect(saved[0]).toMatchObject({
      _id: "tiktok:7712222094121094421",
      title: "SEGMENTO SUFRIMIENTO COLECTIVO: ALQUILERES EN MONTEVIDEO | PARTE 8",
      channel: { name: "Camilanesas", tiktok: "bigchoripanesa", instagram: "holacamilanesas" },
      matchedKeys: ["montevideo-centro-gratht"],
      matchedListingIds: ["mercadolibre:MLU1"],
      publishedAt: "2026-11-25T21:20:34.000Z",
    });
    expect(saved[0]!.segments[0]).toMatchObject({ startSec: 0, endSec: 12, candidates: 2, compared: 2, confirmed: 2 });
    expect(saved[0]!.segments[0]!.matches[0]!.reason).toBe("la misma mesada de granito rojo; el mismo botellero");
    expect(saved[0]!.costUsd).toBe(0.04);
    expect(summary).toMatchObject({ read: 2, failed: 0, listings: 2, matched: 2, stop: "done" });
  });

  it("does not look again at a video already read, and respects the retry wait", async () => {
    const states = new Map<string, VideoState>([
      ["tiktok:7712222094121094421", { ok: true, failures: 0 }],
      ["tiktok:7714076339426331911", { ok: false, failures: 1, nextTryAt: "2026-12-02T00:00:00.000Z" }],
    ]);
    const { deps, saved } = harness({}, states);
    await runReactions(options, deps);
    expect(saved).toEqual([]);
  });

  it("stores a failure instead of a video when it could not be opened", async () => {
    const { deps, saved, failed } = harness({ withVideo: async () => ({ failure: "no se pudo bajar el video" }) });
    const summary = await runReactions(options, deps);
    expect(saved).toEqual([]);
    expect(failed).toHaveLength(2);
    expect(summary.failed).toBe(2);
  });

  it("stops at the monthly budget and at the per-run cap", async () => {
    const poor = harness();
    expect((await runReactions({ ...options, budgetUsd: 0.05 }, poor.deps)).stop).toBe("budget");
    expect(poor.saved).toEqual([]);
    const capped = harness();
    expect((await runReactions({ ...options, maxVideos: 1 }, capped.deps)).stop).toBe("max");
    expect(capped.saved).toHaveLength(1);
  });

  it("never confirms what the first pass called different, and never links what the confirmation rejects", async () => {
    const { deps, saved, confirmedKeys } = harness({ screen: async () => ({ verdict: "distinto", reason: "", costUsd: 0.002 }) });
    await runReactions(options, deps);
    expect(confirmedKeys).toEqual([]);
    expect(saved.every(doc => doc.matchedKeys.length === 0)).toBe(true);
    const strict = harness({ confirm: async () => ({ ok: false, reason: "", costUsd: 0.015 }) });
    await runReactions(options, strict.deps);
    expect(strict.saved.every(doc => doc.matchedKeys.length === 0)).toBe(true);
  });

  it("does not compare a listing that has no candidates", async () => {
    const { deps, saved, compared } = harness({ findRows: async () => [] });
    await runReactions(options, deps);
    expect(compared).toEqual([]);
    expect(saved[0]!.matchedKeys).toEqual([]);
  });
});

describe("isDue", () => {
  it("gives up after the last failure", () => {
    expect(isDue(undefined, NOW)).toBe(true);
    expect(isDue({ ok: false, failures: MAX_FAILURES }, NOW)).toBe(false);
    expect(isDue({ ok: false, failures: 1, nextTryAt: "2026-12-01T00:00:00.000Z" }, NOW)).toBe(true);
  });
});

describe("currency-rental-reactions wiring", () => {
  it("runs daily as a single fork, started on deploy", () => {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const app = require(path.join(ROOT, "ecosystem.config.js")).apps.find((entry: { name: string }) => entry.name === "currency-rental-reactions");
    expect(app).toMatchObject({ script: "dist/sync_rental_reactions.js", cron_restart: "27 22 * * *", autorestart: false, exec_mode: "fork" });
    expect(fs.readFileSync(path.join(ROOT, "scripts/deploy-backend.sh"), "utf8")).toMatch(/OTHER_APPS=\([^)]*\bcurrency-rental-reactions\b/);
  });
});
