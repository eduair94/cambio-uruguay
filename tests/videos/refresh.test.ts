// The rules that decide what reaches the page, and the two guards that stop a bad run from
// replacing a good snapshot. Everything here runs against a synthetic catalogue and a stubbed
// feed reader: no network, no Mongo.
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  buildVideosSnapshot,
  isTransientFeedError,
  MAX_AGE_DAYS,
  scoreVideo,
  snapshotIsEmpty,
  snapshotIsThin,
} from "../../classes/videos/refresh";
import type { ChannelFeed, RawVideo } from "../../classes/videos/sources";
import type { VideoChannel } from "../../classes/videos/types";

/**
 * The fixtures both mock factories close over.
 *
 * `vi.hoisted` and not a plain top-level const: `vi.mock` is hoisted above every import, so its
 * factory runs before a normal const is initialised and would read it in its temporal dead zone.
 * The alternative — `await import()` after the mocks — is top-level await, which the backend's
 * CommonJS build rejects outright (`tsc -p tsconfig.production.json` compiles `tests/` too, so a
 * test that only vitest can parse breaks the deploy).
 */
const fixtures = vi.hoisted(() => {
  const channels: VideoChannel[] = [
    {
      id: "econ-uy",
      channelId: "UCecon",
      name: "Economía UY",
      handle: "@econuy",
      country: "UY",
      kind: "creador",
      needsFilter: false,
      weight: 3,
      blurb: "Economía y nada más.",
    },
    {
      id: "tele-uy",
      channelId: "UCtele",
      name: "Informativo",
      handle: "@teleuy",
      country: "UY",
      kind: "medio",
      needsFilter: true,
      weight: 2,
      blurb: "Informativo generalista.",
    },
    {
      id: "caido",
      channelId: "UCcaido",
      name: "Canal caído",
      handle: "@caido",
      country: "AR",
      kind: "medio",
      needsFilter: true,
      weight: 1,
      blurb: "No responde.",
    },
  ];
  return {
    channels,
    feeds: new Map<string, ChannelFeed | Error>(),
    // One answer per call, in order, before falling back to `feeds`: a feed that fails and then recovers.
    sequences: new Map<string, Array<ChannelFeed | Error>>(),
    calls: new Map<string, number>(),
  };
});

const feeds = fixtures.feeds;

vi.mock("../../classes/videos/channels", () => ({ VIDEO_CHANNELS: fixtures.channels }));

vi.mock("../../classes/videos/sources", async importOriginal => {
  const actual = await importOriginal<typeof import("../../classes/videos/sources")>();
  return {
    ...actual,
    fetchChannelFeed: vi.fn(async (channelId: string) => {
      fixtures.calls.set(channelId, (fixtures.calls.get(channelId) ?? 0) + 1);
      const queued = fixtures.sequences.get(channelId);
      const entry = queued && queued.length > 0 ? queued.shift() : fixtures.feeds.get(channelId);
      if (!entry) throw new Error("sin fixture");
      if (entry instanceof Error) throw entry;
      return entry;
    }),
  };
});

const NOW = new Date("2026-08-18T12:00:00Z");

/** A feed entry, with only the fields a test cares about spelled out. */
function video(over: Partial<RawVideo> & { videoId: string }): RawVideo {
  return {
    title: "Un video",
    description: "",
    url: `https://www.youtube.com/watch?v=${over.videoId}`,
    thumbnail: `https://i.ytimg.com/vi/${over.videoId}/hqdefault.jpg`,
    publishedAt: "2026-08-17T12:00:00Z",
    channelId: "UCecon",
    views: null,
    isShort: false,
    ...over,
  };
}

function feed(name: string, videos: RawVideo[]): ChannelFeed {
  return { name, videos };
}

beforeEach(() => {
  feeds.clear();
  fixtures.sequences.clear();
  fixtures.calls.clear();
  feeds.set("UCecon", feed("Economía UY", []));
  feeds.set("UCtele", feed("Informativo", []));
  feeds.set("UCcaido", new Error("HTTP 404"));
});

describe("buildVideosSnapshot", () => {
  it("publishes a video from a dedicated economy channel even with an untagged title", async () => {
    feeds.set("UCecon", feed("Economía UY", [video({ videoId: "a1", title: "Editorial del lunes" })]));
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos.map(v => v.videoId)).toEqual(["a1"]);
    expect(snap.videos[0]!.topics).toEqual([]);
  });

  it("drops an off-topic video from a generalist channel", async () => {
    feeds.set(
      "UCtele",
      feed("Informativo", [
        video({ videoId: "b1", title: "Resumen de la fecha del fútbol uruguayo", channelId: "UCtele" }),
        video({ videoId: "b2", title: "El dólar cerró en alza", channelId: "UCtele" }),
      ])
    );
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos.map(v => v.videoId)).toEqual(["b2"]);
  });

  it("drops a generalist video that only a bank name made look like money", async () => {
    // Measured against the live feeds: `MONEY_KEYWORDS` contains "itau", so an Itaú ad titled
    // "Kaizen Softworks e Itaú Empresas" cleared a money-verdict filter. A generalist channel must
    // clear a TOPIC, which is a much narrower claim.
    feeds.set(
      "UCtele",
      feed("Informativo", [
        video({ videoId: "ad", title: "Kaizen Softworks e Itaú Empresas", channelId: "UCtele" }),
      ])
    );
    expect((await buildVideosSnapshot(NOW)).videos).toHaveLength(0);
  });

  it("drops Shorts", async () => {
    feeds.set(
      "UCecon",
      feed("Economía UY", [video({ videoId: "s1", title: "El dólar hoy", isShort: true })])
    );
    expect((await buildVideosSnapshot(NOW)).videos).toHaveLength(0);
  });

  it("drops anything older than the window", async () => {
    const old = new Date(NOW.getTime() - (MAX_AGE_DAYS + 1) * 86_400_000).toISOString();
    feeds.set(
      "UCecon",
      feed("Economía UY", [
        video({ videoId: "old", title: "El dólar en su día", publishedAt: old }),
        video({ videoId: "new", title: "El dólar hoy" }),
      ])
    );
    expect((await buildVideosSnapshot(NOW)).videos.map(v => v.videoId)).toEqual(["new"]);
  });

  it("ignores an entry with an unparseable date instead of publishing NaN", async () => {
    feeds.set(
      "UCecon",
      feed("Economía UY", [video({ videoId: "bad", title: "El dólar hoy", publishedAt: "ayer" })])
    );
    expect((await buildVideosSnapshot(NOW)).videos).toHaveLength(0);
  });

  it("keeps one copy of the same title uploaded to two channels", async () => {
    feeds.set("UCecon", feed("Economía UY", [video({ videoId: "x1", title: "El dólar hoy" })]));
    feeds.set(
      "UCtele",
      feed("Informativo", [video({ videoId: "x2", title: "El dólar hoy", channelId: "UCtele" })])
    );
    expect((await buildVideosSnapshot(NOW)).videos).toHaveLength(1);
  });

  it("records a dead channel as down without losing the rest", async () => {
    feeds.set("UCecon", feed("Economía UY", [video({ videoId: "a1", title: "El dólar hoy" })]));
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos).toHaveLength(1);
    const dead = snap.channels.find(c => c.id === "caido")!;
    expect(dead.ok).toBe(false);
    expect(dead.error).toMatch(/404/);
    expect(snap.counts.channelsDown).toBe(1);
    expect(snap.counts.channelsOk).toBe(2);
  });

  it("retries a feed that answered 503 and publishes it when the retry works", async () => {
    // BACKEND-27, 2026-12-11 07:26 UTC: YouTube's Atom feeds answered 503 to 35 of 45 channels at
    // once, the thin-run guard kept the old snapshot and the job exited 1. One more pass recovers them.
    fixtures.sequences.set("UCecon", [
      new Error("HTTP 503"),
      feed("Economía UY", [video({ videoId: "a1", title: "El dólar hoy" })]),
    ]);
    const snap = await buildVideosSnapshot(NOW, { retryDelaysMs: [0, 0] });
    expect(fixtures.calls.get("UCecon")).toBe(2);
    expect(snap.videos.map(v => v.videoId)).toEqual(["a1"]);
    expect(snap.channels.find(c => c.id === "econ-uy")!.ok).toBe(true);
  });

  it("does not retry a channel that answered 404", async () => {
    await buildVideosSnapshot(NOW, { retryDelaysMs: [0, 0] });
    expect(fixtures.calls.get("UCcaido")).toBe(1);
  });

  it("recovers a feed on the second retry when the outage outlasts the first", async () => {
    // BACKEND-27, 2026-12-12 05:26 UTC: the 45 s retry recovered only 8 of 33 channels.
    fixtures.sequences.set("UCecon", [
      new Error("HTTP 503"),
      new Error("HTTP 503"),
      feed("Economía UY", [video({ videoId: "a1", title: "El dólar hoy" })]),
    ]);
    const snap = await buildVideosSnapshot(NOW, { retryDelaysMs: [0, 0] });
    expect(fixtures.calls.get("UCecon")).toBe(3);
    expect(snap.channels.find(c => c.id === "econ-uy")!.ok).toBe(true);
  });

  it("keeps a channel down when every retry fails too", async () => {
    feeds.set("UCecon", new Error("HTTP 503"));
    const snap = await buildVideosSnapshot(NOW, { retryDelaysMs: [0, 0] });
    expect(fixtures.calls.get("UCecon")).toBe(3);
    expect(snap.channels.find(c => c.id === "econ-uy")!.ok).toBe(false);
  });

  it("trusts the feed's own channel name over the catalogue's", async () => {
    feeds.set("UCecon", feed("Economía UY — Oficial", [video({ videoId: "a1", title: "El dólar hoy" })]));
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos[0]!.channelName).toBe("Economía UY — Oficial");
    expect(snap.channels.find(c => c.id === "econ-uy")!.name).toBe("Economía UY — Oficial");
  });

  it("carries the catalogue's identity into the snapshot so the page can credit its sources", async () => {
    const snap = await buildVideosSnapshot(NOW);
    const channel = snap.channels.find(c => c.id === "econ-uy")!;
    expect(channel.country).toBe("UY");
    expect(channel.handle).toBe("@econuy");
    expect(channel.blurb).toBeTruthy();
  });

  it("counts each topic exactly once per video", async () => {
    feeds.set(
      "UCecon",
      feed("Economía UY", [
        video({ videoId: "a1", title: "Impuestos sobre inversiones" }),
        video({ videoId: "a2", title: "El dólar hoy" }),
      ])
    );
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.topicCounts["impuestos-y-dgi"]).toBe(1);
    expect(snap.topicCounts["inversiones-y-bolsa"]).toBe(1);
    expect(snap.topicCounts["dolar-y-cotizaciones"]).toBe(1);
  });

  it("caps how much of the page one prolific Uruguayan channel can take", async () => {
    feeds.set(
      "UCecon",
      feed(
        "Economía UY",
        Array.from({ length: 30 }, (_, i) => video({ videoId: `p${i}`, title: `El dólar, parte ${i}` }))
      )
    );
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos.length).toBeLessThanOrEqual(8);
    expect(snap.channels.find(c => c.id === "econ-uy")!.count).toBe(snap.videos.length);
  });

  it("caps a prolific FOREIGN channel much lower than a Uruguayan one", async () => {
    // Measured on the live feeds: five Spanish/Argentine "economía pura" channels each hit the
    // 8-video Uruguayan ceiling every run and made up 37% of the published list on a page titled
    // "en Uruguay". `caido` is AR in the fixture catalogue above.
    feeds.set(
      "UCcaido",
      feed(
        "Canal AR",
        Array.from({ length: 30 }, (_, i) =>
          video({ videoId: `ar${i}`, title: `El dólar en Argentina, parte ${i}`, channelId: "UCcaido" })
        )
      )
    );
    const snap = await buildVideosSnapshot(NOW);
    const foreign = snap.videos.filter(v => v.channelKey === "caido");
    expect(foreign.length).toBeLessThanOrEqual(3);
    expect(foreign.length).toBeLessThan(8);
  });

  it("builds an embeddable player URL, not the /shorts one", async () => {
    feeds.set("UCecon", feed("Economía UY", [video({ videoId: "a1", title: "El dólar hoy" })]));
    const snap = await buildVideosSnapshot(NOW);
    expect(snap.videos[0]!.embedUrl).toBe("https://www.youtube.com/embed/a1");
  });
});

describe("isTransientFeedError", () => {
  it("retries overload, rate limit and network failures, never a dead channel", () => {
    for (const m of ["HTTP 503", "HTTP 500", "HTTP 429", "The operation was aborted due to timeout", "fetch failed"]) {
      expect(isTransientFeedError(m)).toBe(true);
    }
    for (const m of ["HTTP 404", "HTTP 410", "no es un feed Atom", undefined]) {
      expect(isTransientFeedError(m)).toBe(false);
    }
  });
});

describe("scoreVideo", () => {
  const base = {
    publishedAt: NOW.toISOString(),
    views: null,
    money: "money" as const,
    topics: ["dolar-y-cotizaciones"],
    channelCountry: "UY",
  };

  it("ranks a fresh video above an old one from the same channel", () => {
    const old = { ...base, publishedAt: new Date(NOW.getTime() - 20 * 86_400_000).toISOString() };
    expect(scoreVideo(base, 3, NOW.getTime())).toBeGreaterThan(scoreVideo(old, 3, NOW.getTime()));
  });

  it("does not let a huge foreign audience outrank a Uruguayan channel of the same day", () => {
    // The reason views are capped and logarithmic: a page for Uruguayans that sorts by audience is
    // a page of Spanish and Mexican videos.
    const foreignHit = { ...base, channelCountry: "ES", views: 5_000_000 };
    expect(scoreVideo(base, 3, NOW.getTime())).toBeGreaterThan(
      scoreVideo(foreignHit, 3, NOW.getTime())
    );
  });

  it("never returns NaN when the feed gave no view count", () => {
    expect(Number.isFinite(scoreVideo(base, 1, NOW.getTime()))).toBe(true);
  });
});

describe("write guards", () => {
  it("calls an all-empty snapshot empty", () => {
    expect(snapshotIsEmpty({ videos: [] } as never)).toBe(true);
    expect(snapshotIsEmpty({ videos: [{}] } as never)).toBe(false);
  });

  it("refuses a run that lost more than half its channels", () => {
    const snap = { videos: [{}, {}], counts: { channelsOk: 2, channelsDown: 3 } } as never;
    expect(snapshotIsThin(snap, 0)).toBe(true);
  });

  it("refuses a run that came back with less than half the videos already serving", () => {
    const snap = { videos: [{}, {}], counts: { channelsOk: 5, channelsDown: 0 } } as never;
    expect(snapshotIsThin(snap, 40)).toBe(true);
  });

  it("accepts a healthy run, including the very first one", () => {
    const snap = { videos: new Array(40).fill({}), counts: { channelsOk: 5, channelsDown: 0 } } as never;
    expect(snapshotIsThin(snap, 0)).toBe(false);
    expect(snapshotIsThin(snap, 38)).toBe(false);
  });
});
