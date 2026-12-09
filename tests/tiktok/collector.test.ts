import { describe, expect, it, vi } from "vitest";
import { collect, KEEP_DAYS, stampedTranscript, type CollectDeps } from "../../tiktok-mcp/src/collector";
import type { VideoDetail } from "../../classes/tiktok/detail";

const NOW = new Date("2026-12-09T12:00:00Z");
const NOW_SEC = Math.floor(NOW.getTime() / 1000);
const day = 86_400;

const embedVideo = (id: string, ageDays: number) => ({
  id,
  url: `https://www.tiktok.com/@cuenta/video/${id}`,
  caption: "texto del embed",
  createTime: NOW_SEC - ageDays * day,
  playAddr: null,
  cover: null,
  plays: 100,
});

const detail = (id: string, subtitles = true): VideoDetail => ({
  post: { source: "tiktok", id, url: `https://www.tiktok.com/@cuenta/video/${id}`, lines: ["texto de la página"], createTime: NOW_SEC, author: { uniqueId: "cuenta", nickname: "", secUid: "" }, cover: null, hashtags: ["sueldo"] },
  publishedAt: NOW.toISOString(),
  durationSec: 90,
  stats: { plays: 5000, likes: 1, comments: 2, shares: 3, saves: 40 },
  country: "UY",
  suggestedSearches: ["sueldo minimo uruguay"],
  music: null,
  playAddr: null,
  playCookie: null,
  subtitles: subtitles ? [{ language: "spa-ES", source: "ASR", url: "https://v16.tiktok.com/es.vtt" }] : [],
});

const deps = (over: Partial<CollectDeps> = {}): CollectDeps => ({
  readChannel: vi.fn(async () => ({
    nickname: "",
    failure: null,
    videos: [embedVideo("7700000000000000001", 1), embedVideo("7700000000000000002", 3), embedVideo("7700000000000000003", 30)],
  })),
  readDetail: vi.fn(async (url: string) => detail(url.split("/").pop()!)),
  fetchTranscript: vi.fn(async () => [{ start: 65, text: "el mínimo sube" }]),
  sleep: vi.fn(async () => {}),
  now: () => NOW,
  ...over,
});

describe("collect", () => {
  it("posts new videos with transcript and refreshes only the reach of young known ones", async () => {
    const d = deps();
    const result = await collect(["cuenta"], { seen: { "7700000000000000002": NOW_SEC - 3 * day, "7700000000000000003": NOW_SEC - 30 * day } }, d, 0);
    expect(result.channels).toEqual([{ handle: "cuenta", videos: 3, failure: null }]);
    // The 30-day-old known video is not read again.
    expect(result.videos.map(v => v.id)).toEqual(["7700000000000000001", "7700000000000000002"]);
    const [fresh, refresh] = result.videos;
    expect(fresh).toMatchObject({ caption: "texto de la página", plays: 5000, saves: 40, transcriptStatus: "ok", transcript: { text: "[1:05] el mínimo sube" } });
    expect(refresh).not.toHaveProperty("transcript");
    expect(refresh!.plays).toBe(5000);
    expect(result.state.seen["7700000000000000001"]).toBe(NOW_SEC - day);
  });

  it("does not mark as seen a video whose page TikTok did not serve, and says why there is no text", async () => {
    const result = await collect(["cuenta"], { seen: {} }, deps({ readDetail: vi.fn(async (url: string) => (url.endsWith("1") ? null : detail(url.split("/").pop()!, false))) }), 0);
    const [unread, silent] = result.videos;
    expect(unread).toMatchObject({ caption: "texto del embed", plays: 100, transcript: null, transcriptStatus: "unread" });
    expect(silent).toMatchObject({ transcript: null, transcriptStatus: "none" });
    expect(result.state.seen).not.toHaveProperty("7700000000000000001");
    expect(result.state.seen).toHaveProperty("7700000000000000002");
  });

  it("asks Whisper only for new videos without a usable TikTok track", async () => {
    const speechToText = vi.fn(async () => [{ start: 3, text: "rigen nuevas tarifas" }]);
    const result = await collect(
      ["cuenta"],
      { seen: { "7700000000000000002": NOW_SEC - 3 * day } },
      deps({
        readDetail: vi.fn(async (url: string) => detail(url.split("/").pop()!, !url.endsWith("1"))),
        fetchTranscript: vi.fn(async () => null),
        speechToText,
      }),
      0,
    );
    const [silent, refresh, expired] = result.videos;
    expect(silent).toMatchObject({ transcriptStatus: "ok", transcript: { source: "whisper", text: "[0:03] rigen nuevas tarifas" } });
    expect(refresh).not.toHaveProperty("transcript");
    expect(expired).toMatchObject({ transcriptStatus: "ok", transcript: { source: "whisper" } });
    // The known video is a stats refresh: no audio for it.
    expect(speechToText).toHaveBeenCalledTimes(2);
  });

  it("keeps none/expired when Whisper hears nothing", async () => {
    const result = await collect(
      ["cuenta"],
      { seen: {} },
      deps({ readDetail: vi.fn(async (url: string) => detail(url.split("/").pop()!, false)), speechToText: vi.fn(async () => null) }),
      0,
    );
    expect(result.videos.every(v => v.transcriptStatus === "none" && v.transcript === null)).toBe(true);
  });

  it("forgets old state and reports an account that did not answer", async () => {
    const result = await collect(
      ["caida"],
      { seen: { old: NOW_SEC - (KEEP_DAYS + 1) * day, recent: NOW_SEC - day } },
      deps({ readChannel: vi.fn(async () => ({ videos: [], nickname: "", failure: "HTTP 404" })) }),
      0,
    );
    expect(result.channels).toEqual([{ handle: "caida", videos: 0, failure: "HTTP 404" }]);
    expect(Object.keys(result.state.seen)).toEqual(["recent"]);
  });

  it("stamps each cue with minute:second", () => {
    expect(stampedTranscript([{ start: 0.4, text: "hola" }, { start: 125, text: "chau" }])).toBe("[0:00] hola\n[2:05] chau");
  });
});
