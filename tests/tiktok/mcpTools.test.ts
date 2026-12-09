import { describe, expect, it, vi } from "vitest";
import { channelVideos, frameStep, siteCoverage, ToolError, videoReport, type Deps } from "../../tiktok-mcp/src/tools";
import type { VideoDetail } from "../../classes/tiktok/detail";

const detail: VideoDetail = {
  post: {
    source: "tiktok",
    id: "7700000000000000001",
    url: "https://www.tiktok.com/@creador.uy/video/7700000000000000001",
    lines: ["Cuánto sale alquilar"],
    createTime: 1765000000,
    author: { uniqueId: "creador.uy", nickname: "Creador", secUid: "" },
    cover: null,
    hashtags: [],
  },
  publishedAt: "2025-12-06T05:46:40.000Z",
  durationSec: 229,
  stats: { plays: 1, likes: 1, comments: 1, shares: 1, saves: 1 },
  country: "UY",
  suggestedSearches: [],
  music: null,
  playAddr: "https://v16.tiktok.com/v.mp4",
  playCookie: "tt_chain_token=abc",
  subtitles: [{ language: "spa-ES", source: "ASR", url: "https://v16.tiktok.com/es.vtt" }],
};

const deps = (over: Partial<Deps> = {}): Deps => ({
  readChannel: vi.fn(async () => ({ videos: [], nickname: "", failure: null })),
  resolveUrl: vi.fn(async (url: string) => (url.includes("/video/") ? detail.post.url : null)),
  readDetail: vi.fn(async () => detail),
  fetchTranscript: vi.fn(async () => [
    { start: 0, text: "hola" },
    { start: 65, text: "son 13 500 pesos" },
  ]),
  speechToText: vi.fn(async () => ({ note: "No hay clave de OpenAI." })),
  fetch: vi.fn() as unknown as typeof fetch,
  ...over,
});

describe("videoReport", () => {
  it("returns the detail without the signed URL or the session cookie, and the transcript", async () => {
    const report = await videoReport(detail.post.url, false, deps());
    expect(report.detail).not.toHaveProperty("playAddr");
    expect(report.detail).not.toHaveProperty("playCookie");
    expect(report.transcript).toEqual({ language: "spa-ES", source: "ASR", text: "hola son 13 500 pesos", truncated: false });
    const stamped = await videoReport(detail.post.url, true, deps());
    expect(stamped.transcript?.text).toBe("[0:00] hola\n[1:05] son 13 500 pesos");
  });

  it("says why there is no transcript", async () => {
    const none = await videoReport(detail.post.url, false, deps({ readDetail: vi.fn(async () => ({ ...detail, subtitles: [] })) }));
    expect(none.transcript).toBeNull();
    expect(none.transcriptNote).toMatch(/no publicó/);
    const expired = await videoReport(detail.post.url, false, deps({ fetchTranscript: vi.fn(async () => null) }));
    expect(expired.transcriptNote).toMatch(/vencido/);
  });

  it("falls back to Whisper when TikTok publishes no transcript, and says so", async () => {
    const speechToText = vi.fn(async () => ({ cues: [{ start: 0, text: "rigen nuevas tarifas" }, { start: 4.2, text: "212,84 pesos" }] }));
    const none = await videoReport(detail.post.url, true, deps({ readDetail: vi.fn(async () => ({ ...detail, subtitles: [] })), speechToText }));
    expect(none.transcript).toEqual({ language: "es", source: "whisper", text: "[0:00] rigen nuevas tarifas\n[0:04] 212,84 pesos", truncated: false });
    expect(none.transcriptNote).toMatch(/no publicó.*Whisper/);
    // An expired TikTok track also falls back; TikTok's own track, when it answers, never calls Whisper.
    const expired = await videoReport(detail.post.url, false, deps({ fetchTranscript: vi.fn(async () => null), speechToText }));
    expect(expired.transcript?.source).toBe("whisper");
    expect(expired.transcriptNote).toMatch(/vencido/);
    speechToText.mockClear();
    await videoReport(detail.post.url, false, deps({ speechToText }));
    expect(speechToText).not.toHaveBeenCalled();
  });

  it("explains a URL that is not a video and a video TikTok does not return", async () => {
    await expect(videoReport("https://example.com", false, deps())).rejects.toThrow(ToolError);
    await expect(videoReport(detail.post.url, false, deps({ readDetail: vi.fn(async () => null) }))).rejects.toThrow(/borrado o privado/);
  });
});

describe("channelVideos", () => {
  it("accepts @handle, a bare handle or the profile URL", async () => {
    const d = deps();
    await channelVideos("@creador.uy", d);
    await channelVideos("https://www.tiktok.com/@creador.uy?lang=es", d);
    expect((d.readChannel as ReturnType<typeof vi.fn>).mock.calls.map(c => c[0])).toEqual(["creador.uy", "creador.uy"]);
    await expect(channelVideos("x", deps({ readChannel: vi.fn(async () => ({ videos: [], nickname: "", failure: "HTTP 404" })) }))).rejects.toThrow(/HTTP 404/);
  });
});

describe("frameStep", () => {
  it("fits the whole video in six sheets of six frames", () => {
    expect(frameStep(229)).toBe(7);
    expect(frameStep(30)).toBe(1);
    expect(frameStep(null)).toBe(3);
    expect(frameStep(229, 2)).toBe(2);
  });
});

describe("siteCoverage", () => {
  it("keeps pages and passages of the site search", async () => {
    const fetchFake = vi.fn(async () =>
      new Response(
        JSON.stringify({
          pages: [{ title: "Alquileres", url: "https://cambio-uruguay.com/alquileres-uruguay", type: "page", section: "Vivienda" }],
          content: [{ title: "Análisis", url: "https://cambio-uruguay.com/analisis-alquileres-uruguay", crawledAt: "2026-12-09", passages: [{ heading: "Monoambientes", text: "La mediana" }] }],
          indexedAt: "2026-12-09T04:20:00.000Z",
        }),
      ),
    );
    const coverage = await siteCoverage("  alquiler   monoambiente ", deps({ fetch: fetchFake as unknown as typeof fetch }));
    expect((fetchFake.mock.calls[0] as unknown as [string])[0]).toContain("/api/site/search?q=alquiler%20monoambiente&limit=8");
    expect(coverage.pages[0]?.url).toBe("https://cambio-uruguay.com/alquileres-uruguay");
    expect(coverage.passages[0]?.excerpts).toEqual(["Monoambientes: La mediana"]);
    await expect(siteCoverage("x", deps())).rejects.toThrow(ToolError);
  });
});
