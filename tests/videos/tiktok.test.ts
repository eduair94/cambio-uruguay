import { describe, expect, it, vi } from "vitest";
import type { ChannelRead, ChannelVideo } from "../../classes/tiktok/creator";
import { parseChannelEmbed, titleFromCaption } from "../../classes/tiktok/creator";
import {
  buildTiktokList,
  captionDescription,
  isTiktokCdn,
  mirrorCoverTo,
  withoutReplyLabel,
  TIKTOK_MAX_PER_CHANNEL,
  type TiktokDeps,
} from "../../classes/videos/tiktok";
import { TIKTOK_CHANNELS } from "../../classes/videos/tiktokChannels";
import type { TiktokChannel, VideoItem } from "../../classes/videos/types";

const NOW = new Date("2026-12-09T12:00:00Z");
/** A TikTok id whose high 32 bits are the given day. */
const idAt = (iso: string, n = 0): string => String(BigInt(Math.floor(Date.parse(iso) / 1000)) * 4_294_967_296n + BigInt(n));

const video = (id: string, caption: string, cover: string | null = "https://p16-common-sign.tiktokcdn.com/c.jpeg"): ChannelVideo => ({
  id,
  url: `https://www.tiktok.com/@x/video/${id}`,
  caption,
  createTime: Math.floor(Number(BigInt(id) >> 32n)),
  playAddr: null,
  cover,
  plays: 1200,
});

const channel = (id: string, needsFilter: boolean): TiktokChannel => ({
  id,
  handle: id.replace(/-/g, "_"),
  name: id,
  country: "UY",
  kind: "medio",
  needsFilter,
  weight: 2,
  blurb: "",
});

function deps(reads: Record<string, ChannelRead>, related: Record<string, string> = {}): TiktokDeps & { relate: ReturnType<typeof vi.fn>; mirrorCover: ReturnType<typeof vi.fn> } {
  return {
    read: async handle => reads[handle] ?? { videos: [], nickname: "", failure: "HTTP 400" },
    mirrorCover: vi.fn(async (id: string) => `https://fotos.cambio-uruguay.com/tt/${id}/abc.jpg`),
    relate: vi.fn(async (title: string) => {
      const path = Object.entries(related).find(([word]) => title.toLowerCase().includes(word))?.[1];
      return path ? { path, title: path, coverage: 1 } : null;
    }),
  };
}

describe("buildTiktokList", () => {
  const news = channel("news", true);
  const money = channel("money", false);
  const peajes = idAt("2026-12-08T10:00:00Z", 1);
  const futbol = idAt("2026-12-08T11:00:00Z", 2);
  const patente = idAt("2026-12-07T11:00:00Z", 3);
  const charla = idAt("2026-12-07T12:00:00Z", 4);
  const viejo = idAt("2026-08-01T12:00:00Z", 5);

  const reads: Record<string, ChannelRead> = {
    news: {
      nickname: "Noticias",
      failure: null,
      videos: [
        video(peajes, "Cambiaron las tarifas de los peajes en Uruguay. Rige desde el 1.º #peajes"),
        video(futbol, "Golazo en el Centenario. Mirá la jugada"),
        video(patente, "Patentes 2027: qué cambia para los vehículos."),
        video(viejo, "La inflación de julio. Detalles"),
      ],
    },
    money: { nickname: "Plata", failure: null, videos: [video(charla, "Respuesta a @Juan Pérez. Hoy hablamos de bancos")] },
  };

  it("keeps a generalist account's video only with a topic or a page of the site", async () => {
    const d = deps(reads, { patente: "/calculadora-de-patente-uruguay" });
    const result = await buildTiktokList([news, money], [], {}, d, NOW);
    const ids = result.videos.map(item => item.videoId);
    expect(ids).toContain(patente); // no topic, but the site has the page
    expect(ids).not.toContain(futbol); // neither
    expect(ids).not.toContain(viejo); // older than the window
    expect(ids).toContain(charla); // dedicated account: no filter
    expect(result.carried).toBe(false);
    const p = result.videos.find(item => item.videoId === patente)!;
    expect(p.relatedPage).toEqual({ path: "/calculadora-de-patente-uruguay", title: "/calculadora-de-patente-uruguay", coverage: 1, checkedAt: NOW.toISOString() });
    expect(p).toMatchObject({ platform: "tiktok", channelHandle: "@news", embedUrl: `https://www.tiktok.com/player/v1/${patente}`, views: 1200 });
    expect(p.thumbnail).toBe(`https://fotos.cambio-uruguay.com/tt/${patente}/abc.jpg`);
    // The memory covers rejected videos too, so next hour relates nothing again.
    expect(Object.keys(result.memo).sort()).toEqual([charla, futbol, patente, peajes].sort());
    expect(result.memo[futbol]).toBeNull();
  });

  it("drops TikTok's reply label from the title", async () => {
    const result = await buildTiktokList([money], [], {}, deps(reads), NOW);
    expect(result.videos[0]!.title).toBe("Hoy hablamos de bancos");
  });

  it("reuses covers and related pages instead of fetching them again", async () => {
    const first = await buildTiktokList([news, money], [], {}, deps(reads, { patente: "/x-patente" }), NOW);
    const d = deps(reads);
    const second = await buildTiktokList([news, money], first.videos, first.memo, d, NOW);
    expect(d.relate).not.toHaveBeenCalled();
    expect(d.mirrorCover).not.toHaveBeenCalled();
    expect(second.videos.map(item => item.thumbnail)).toEqual(first.videos.map(item => item.thumbnail));
    expect(second.videos.find(item => item.videoId === patente)!.relatedPage?.path).toBe("/x-patente");
  });

  it("looks a related page up again after a week, keeping it if the index does not load", async () => {
    const first = await buildTiktokList([news], [], {}, deps(reads, { patente: "/old-patente" }), NOW);
    const later = new Date(NOW.getTime() + 8 * 86_400_000);
    const refreshed = await buildTiktokList([news], first.videos, first.memo, deps(reads, { patente: "/new-patente" }), later);
    expect(refreshed.memo[patente]).toMatchObject({ path: "/new-patente", checkedAt: later.toISOString() });
    const offline = deps(reads);
    offline.relate.mockResolvedValue(undefined);
    const kept = await buildTiktokList([news], first.videos, first.memo, offline, later);
    expect(kept.memo[patente]).toMatchObject({ path: "/old-patente" });
  });

  it("never downloads a cover from outside TikTok's CDN", async () => {
    const d = deps({ money: { nickname: "", failure: null, videos: [video(charla, "Bancos hoy.", "https://evil.example/c.jpg")] } });
    const result = await buildTiktokList([money], [], {}, d, NOW);
    expect(d.mirrorCover).not.toHaveBeenCalled();
    expect(result.videos[0]!.thumbnail).toBe("");
  });

  it("carries the previous list forward when no account answered", async () => {
    const previous = [{ videoId: "1", channelKey: "news" } as VideoItem];
    const result = await buildTiktokList([news], previous, { "1": null }, deps({}), NOW);
    expect(result.carried).toBe(true);
    expect(result.videos).toEqual(previous);
    expect(result.memo).toEqual({ "1": null });
    expect(result.channels[0]).toMatchObject({ ok: false, error: "HTTP 400", count: 1, platform: "tiktok" });
  });

  it("caps each account", async () => {
    const many = Array.from({ length: TIKTOK_MAX_PER_CHANNEL + 4 }, (_, i) => video(idAt("2026-12-01T00:00:00Z", 10 + i), `Ahorro número ${i}. Consejo`));
    const result = await buildTiktokList([money], [], {}, deps({ money: { nickname: "", failure: null, videos: many } }), NOW);
    expect(result.videos).toHaveLength(TIKTOK_MAX_PER_CHANNEL);
  });
});

describe("caption helpers", () => {
  it("strips the reply label without eating the caption", () => {
    expect(withoutReplyLabel("Respuesta a @Julián Rivas. Sí, conviene")).toBe("Sí, conviene");
    expect(withoutReplyLabel("Respuesta a @fede Te explico cómo")).toBe("Te explico cómo");
    expect(withoutReplyLabel("Sin respuesta acá")).toBe("Sin respuesta acá");
  });

  it("builds the description without hashtags or the repeated title", () => {
    expect(captionDescription("Cambiaron los peajes. Rige desde el 1.º #peajes #uruguay", "Cambiaron los peajes.")).toBe("Rige desde el 1.º");
    expect(captionDescription("x".repeat(400), "")).toHaveLength(280);
    // A title cut short continues below: said with an ellipsis, on a whole word, without Markdown marks.
    const long = `${"palabra ".repeat(20)}**final** #uruguay`;
    const title = titleFromCaption(long);
    expect(title).toMatch(/palabra…$/);
    expect(captionDescription(long, title)).toMatch(/^…palabra .*palabra final$/);
  });

  it("recognises TikTok's image hosts only", () => {
    expect(isTiktokCdn("https://p16-common-sign.tiktokcdn.com/a.jpeg")).toBe(true);
    expect(isTiktokCdn("https://p19-sign.tiktokcdn-us.com/a.jpeg")).toBe(true);
    expect(isTiktokCdn("https://tiktokcdn.com.evil.example/a.jpeg")).toBe(false);
    expect(isTiktokCdn("http://p16.tiktokcdn.com/a.jpeg")).toBe(false);
  });
});

describe("mirrorCoverTo", () => {
  const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(4_000, 1)]);
  const ok = (bytes: Buffer): typeof fetch => (async () => new Response(new Uint8Array(bytes))) as unknown as typeof fetch;

  it("stores the cover under a content-hashed name and returns its public URL", async () => {
    const put = vi.fn(async (name: string) => ({ fileName: name, fileId: "f", size: 1 }));
    const url = await mirrorCoverTo({ put }, "7717273610850733364", "https://p16-common-sign.tiktokcdn.com/c.jpeg", ok(jpeg));
    expect(url).toMatch(/^https:\/\/fotos\.cambio-uruguay\.com\/tt\/7717273610850733364\/[0-9a-f]{16}\.jpg$/);
    expect(put).toHaveBeenCalledWith(expect.stringMatching(/^tt\/7717273610850733364\//), jpeg, "image/jpeg");
  });

  it("refuses what is not an image, and never throws", async () => {
    const put = vi.fn();
    expect(await mirrorCoverTo({ put }, "7717273610850733364", "https://p16-common-sign.tiktokcdn.com/c.jpeg", ok(Buffer.from("<html>".repeat(1000))))).toBeNull();
    const failing = (async () => { throw new Error("red"); }) as unknown as typeof fetch;
    expect(await mirrorCoverTo({ put }, "7717273610850733364", "https://p16-common-sign.tiktokcdn.com/c.jpeg", failing)).toBeNull();
    expect(put).not.toHaveBeenCalled();
  });
});

describe("parseChannelEmbed (cover and plays)", () => {
  it("reads the signed cover from TikTok's CDN and the play count", () => {
    const html = `<script id="__FRONTITY_CONNECT_STATE__">${JSON.stringify({
      source: { data: { "/embed/@x": { userInfo: { uniqueId: "x" }, videoList: [
        { id: "7717273610850733364", desc: "a", coverUrl: "https://p16-common-sign.tiktokcdn.com/c.jpeg", playCount: 154 },
        { id: "7717298391843163413", desc: "b", coverUrl: "javascript:1", playCount: -3 },
      ] } } },
    })}</script>`;
    const read = parseChannelEmbed(html, "x");
    expect(read.videos[0]).toMatchObject({ cover: "https://p16-common-sign.tiktokcdn.com/c.jpeg", plays: 154 });
    expect(read.videos[1]).toMatchObject({ cover: null, plays: null });
  });
});

describe("TikTok catalogue", () => {
  it("has unique keys and well-formed handles of Uruguayan accounts", () => {
    expect(TIKTOK_CHANNELS.length).toBeGreaterThan(3);
    expect(new Set(TIKTOK_CHANNELS.map(c => c.id)).size).toBe(TIKTOK_CHANNELS.length);
    expect(new Set(TIKTOK_CHANNELS.map(c => c.handle)).size).toBe(TIKTOK_CHANNELS.length);
    for (const c of TIKTOK_CHANNELS) {
      expect(c.id, c.handle).toMatch(/^tt-[a-z0-9]+(?:-[a-z0-9]+)*$/);
      expect(c.handle, c.id).toMatch(/^[\w.]{2,24}$/);
      expect(c.handle, c.id).not.toMatch(/^@/);
      expect(c.country).toBe("UY");
      expect(c.blurb.length, c.id).toBeGreaterThan(30);
    }
  });
});
