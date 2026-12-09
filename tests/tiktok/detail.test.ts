import { describe, expect, it, vi } from "vitest";
import { readVideoDetail, videoDetailFromItemStruct } from "../../classes/tiktok/detail";
import { fetchTranscript, parseWebVtt, subtitleTracks, transcriptText } from "../../classes/tiktok/transcript";
import { itemStructFromVideoHtml, postFromVideoHtml } from "../../classes/rentals/sources/tiktok/page";

// Synthetic: the shape TikTok's video page embeds (measured 2026-12-09), invented values.
const item = {
  id: "7700000000000000001",
  desc: "Cuánto sale alquilar en Montevideo",
  createTime: 1765000000,
  author: { uniqueId: "creador.uy", nickname: "Creador" },
  stats: { playCount: 24600, diggCount: 2091, commentCount: 47, shareCount: 162, collectCount: "90" },
  video: {
    duration: 229,
    playAddr: "https://v16-webapp.tiktok.com/video.mp4?sig=1",
    subtitleInfos: [
      { LanguageCodeName: "eng-US", Source: "MT", Format: "webvtt", Url: "https://v16.tiktok.com/en.vtt" },
      { LanguageCodeName: "spa-ES", Source: "ASR", Format: "webvtt", Url: "https://v16.tiktok.com/es.vtt" },
      { LanguageCodeName: "spa-ES", Source: "ASR", Format: "creator_caption", Url: "https://v16.tiktok.com/x" },
    ],
  },
  locationCreated: "uy",
  suggestedWords: ["alquiler montevideo", "alquiler montevideo", ""],
  music: { title: "sonido original", authorName: "Creador" },
  textExtra: [{ hashtagName: "alquiler" }],
};

const VTT = `WEBVTT

1
00:00:00.120 --> 00:00:02.500
alquiler <c>económico</c> con patio

2
00:01:05.5 --> 00:01:07.000
son 13 500 pesos
por mes
`;

describe("videoDetailFromItemStruct", () => {
  it("adds reach, length, country, suggested searches and tracks to the post", () => {
    const detail = videoDetailFromItemStruct(item)!;
    expect(detail.post.url).toBe("https://www.tiktok.com/@creador.uy/video/7700000000000000001");
    expect(detail.post.hashtags).toEqual(["alquiler"]);
    expect(detail.publishedAt).toBe(new Date(1765000000 * 1000).toISOString());
    expect(detail.durationSec).toBe(229);
    expect(detail.stats).toEqual({ plays: 24600, likes: 2091, comments: 47, shares: 162, saves: 90 });
    expect(detail.country).toBe("UY");
    expect(detail.suggestedSearches).toEqual(["alquiler montevideo"]);
    expect(detail.music).toBe("sonido original · Creador");
    expect(detail.subtitles.map(t => t.url)).toEqual(["https://v16.tiktok.com/es.vtt", "https://v16.tiktok.com/en.vtt"]);
  });

  it("refuses what is not a video and tolerates missing extras", () => {
    expect(videoDetailFromItemStruct(null)).toBeNull();
    expect(videoDetailFromItemStruct({ ...item, id: "x" })).toBeNull();
    const bare = videoDetailFromItemStruct({ id: item.id, createTime: item.createTime, author: item.author })!;
    expect(bare.stats.plays).toBeNull();
    expect(bare.country).toBeNull();
    expect(bare.subtitles).toEqual([]);
    expect(bare.playAddr).toBeNull();
    expect(bare.playCookie).toBeNull();
  });
});

describe("transcript", () => {
  it("parses WebVTT cues without numbers, markup or line breaks", () => {
    const cues = parseWebVtt(VTT);
    expect(cues).toEqual([
      { start: 0.12, text: "alquiler económico con patio" },
      { start: 65.5, text: "son 13 500 pesos por mes" },
    ]);
    expect(transcriptText(cues)).toBe("alquiler económico con patio son 13 500 pesos por mes");
    expect(parseWebVtt("")).toEqual([]);
  });

  it("drops tracks that are not WebVTT over https", () => {
    expect(subtitleTracks({ subtitleInfos: [{ Format: "webvtt", Url: "http://x" }] })).toEqual([]);
    expect(subtitleTracks(null)).toEqual([]);
  });

  it("downloads a track with a TikTok Referer, and gives up on an expired one", async () => {
    const ok = vi.fn(async () => new Response(VTT));
    const track = subtitleTracks(item.video)[0]!;
    expect(await fetchTranscript(track, ok as unknown as typeof fetch)).toHaveLength(2);
    expect((ok.mock.calls[0] as unknown as [string, RequestInit])[1].headers).toMatchObject({ referer: "https://www.tiktok.com/" });
    const expired = vi.fn(async () => new Response("", { status: 403 }));
    expect(await fetchTranscript(track, expired as unknown as typeof fetch)).toBeNull();
  });
});

describe("video page", () => {
  const html = `<html><script id="__UNIVERSAL_DATA_FOR_REHYDRATION__" type="application/json">${JSON.stringify({
    __DEFAULT_SCOPE__: { "webapp.video-detail": { itemInfo: { itemStruct: item } } },
  })}</script></html>`;

  it("reads the same itemStruct for the post and for the detail", async () => {
    expect((itemStructFromVideoHtml(html) as { id: string }).id).toBe(item.id);
    expect(postFromVideoHtml(html)?.id).toBe(item.id);
    expect(itemStructFromVideoHtml("<html></html>")).toBeNull();
    const page = vi.fn(async () =>
      new Response(html, { headers: [["set-cookie", "tt_chain_token=abc; Path=/; Secure"], ["set-cookie", "ttwid=1%7Cx; HttpOnly"]] }),
    );
    const detail = await readVideoDetail(
      "https://www.tiktok.com/@creador.uy/video/7700000000000000001?lang=es",
      page as unknown as typeof fetch,
    );
    expect(detail?.stats.plays).toBe(24600);
    // The page's playAddr needs the cookies the page set; only name=value goes back.
    expect(detail?.playCookie).toBe("tt_chain_token=abc; ttwid=1%7Cx");
    expect((page.mock.calls[0] as unknown as [string])[0]).toBe("https://www.tiktok.com/@creador.uy/video/7700000000000000001");
    expect(await readVideoDetail("https://www.tiktok.com/@creador.uy", page as unknown as typeof fetch)).toBeNull();
    // A WAF challenge first: the next user agent gets the page, and the cookies are that page's.
    const waf = vi
      .fn()
      .mockResolvedValueOnce(new Response("<html><title>TikTok - Make Your Day</title></html>", { headers: [["set-cookie", "waf=1"]] }))
      .mockResolvedValueOnce(new Response(html, { headers: [["set-cookie", "ttwid=2; HttpOnly"]] }));
    const retried = await readVideoDetail("https://www.tiktok.com/@creador.uy/video/7700000000000000001", waf as unknown as typeof fetch);
    expect(retried?.stats.plays).toBe(24600);
    expect(retried?.playCookie).toBe("ttwid=2");
    expect(waf).toHaveBeenCalledTimes(2);
    const gone = vi.fn(async () => new Response("", { status: 404 }));
    expect(await readVideoDetail("https://www.tiktok.com/@creador.uy/video/7700000000000000001", gone as unknown as typeof fetch)).toBeNull();
  });
});
