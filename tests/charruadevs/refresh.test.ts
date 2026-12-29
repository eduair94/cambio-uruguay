import { beforeEach, describe, expect, it, vi } from "vitest";

// vi.mock se eleva arriba de todo: lo que sus fábricas usan tiene que nacer en vi.hoisted.
const { store, fetchRange, fetchNewestSince, classifyPosts, classifyComments } = vi.hoisted(() => ({
  store: {
    ensureIndexes: vi.fn(),
    upsertTexts: vi.fn(async (d: unknown[]) => d.length),
    knownRids: vi.fn(async () => new Set<string>()),
    threadInfo: vi.fn(async () => new Map()),
    recentRids: vi.fn(async () => [] as string[]),
    latestTextUtc: vi.fn(async () => null as number | null),
    applyLive: vi.fn(async () => 0),
    loadAnalyzeRows: vi.fn(async () => []),
    loadQuotePool: vi.fn(async () => []),
    loadState: vi.fn(),
    saveState: vi.fn(),
    storedSnapshotTexts: vi.fn(async () => 0),
    loadStoredFred: vi.fn(async () => []),
    saveSnapshot: vi.fn(),
    storedTextCount: vi.fn(async () => 0),
  },
  fetchRange: vi.fn(),
  fetchNewestSince: vi.fn(),
  classifyPosts: vi.fn(),
  classifyComments: vi.fn(),
}));

vi.mock("../../classes/charruadevs/store", () => store);
vi.mock("../../classes/charruadevs/harvest", async (importActual) => ({
  ...(await importActual<typeof import("../../classes/charruadevs/harvest")>()),
  fetchRange,
}));
vi.mock("../../classes/charruadevs/classify", () => ({ CLASSIFIER_MODEL: "m", classifyPosts, classifyComments }));
vi.mock("../../classes/charruadevs/fred", () => ({ fetchFred: async () => null }));
vi.mock("../../classes/reddit", () => ({ fetchInfoLive: async () => null, fetchNewestSince }));

import { ArcticUnavailableError } from "../../classes/charruadevs/harvest";
import { isThin, outageTolerated, runRefresh } from "../../classes/charruadevs/refresh";
import type { HarvestState } from "../../classes/charruadevs/types";

const emptyLex = { no_hay_laburo: 0, saturado: 0, despidos: 0, reemplazo_ia: 0, ia_menciones: 0, optimismo: 0 };
const NOW = new Date("2026-09-15T12:00:00Z");

describe("refresh", () => {
  beforeEach(() => {
    for (const f of Object.values(store)) f.mockClear();
    fetchRange.mockReset();
    fetchNewestSince.mockReset();
    fetchNewestSince.mockResolvedValue(null);
    classifyPosts.mockReset();
    classifyComments.mockReset();
    store.knownRids.mockResolvedValue(new Set());
    store.storedSnapshotTexts.mockResolvedValue(0);
    store.loadState.mockResolvedValue({
      months: [{ m: "2026-08", posts: 9, comments: 99, candidates: 50, classified: 50, lex: emptyLex, lexN: 99 }],
    });
  });

  it("skips the day, writing nothing, while Arctic Shift is down and the last good run is recent", async () => {
    store.loadState.mockResolvedValue({ months: [], lastRunAt: "2026-09-14T12:14:00Z" });
    fetchRange.mockRejectedValue(new ArcticUnavailableError("HTTP 500"));
    const report = await runRefresh({ now: NOW });
    expect(report).toMatchObject({ sourceDown: true, wrote: false });
    expect(report.reason).toContain("HTTP 500");
    expect(store.saveState).not.toHaveBeenCalled();
    expect(store.saveSnapshot).not.toHaveBeenCalled();
  });

  it("still fails when the outage outlasts the grace, or when the error is not an outage", async () => {
    fetchRange.mockRejectedValue(new ArcticUnavailableError("HTTP 500"));
    store.loadState.mockResolvedValue({ months: [], lastRunAt: "2026-09-07T12:14:00Z" });
    await expect(runRefresh({ now: NOW })).rejects.toThrow(/HTTP 500/);
    store.loadState.mockResolvedValue({ months: [], lastRunAt: "2026-09-14T12:14:00Z" });
    fetchRange.mockRejectedValue(new Error("arctic-shift HTTP 400: bad"));
    await expect(runRefresh({ now: NOW })).rejects.toThrow(/HTTP 400/);
  });

  describe("with Arctic Shift down", () => {
    const utc = (iso: string) => Date.parse(iso) / 1000;
    const row = (m: string, comments: number) => ({
      m,
      posts: 10,
      comments,
      candidates: 5,
      classified: 5,
      lex: { ...emptyLex, saturado: 3 },
      lexN: comments,
    });
    const comment = (id: string, iso: string, body = "el mercado está saturado") => ({
      id,
      link_id: "t3_viejo",
      created_utc: utc(iso),
      body,
      author: "u",
    });
    /** Como `fetchNewestSince`: sólo lo estrictamente posterior a la fecha pedida. */
    const redditLists = (comments: ReturnType<typeof comment>[]) =>
      fetchNewestSince.mockImplementation(async (_sub: string, listing: string, since: number) => ({
        items: listing === "comments" ? comments.filter((c) => c.created_utc > since) : [],
        reached: true,
      }));
    const savedState = () => store.saveState.mock.calls[0][0] as HarvestState;
    const rowOf = (m: string) => savedState().months.find((r) => r.m === m);

    it("adds what Reddit lists after the covered point, past any grace, without counting twice", async () => {
      store.loadState.mockResolvedValue({
        months: [row("2026-09", 100)],
        lastRunAt: "2026-08-20T12:00:00Z",
        coveredTo: utc("2026-09-10T00:00:00Z"),
      });
      fetchRange.mockRejectedValue(new ArcticUnavailableError("fetch failed"));
      const listed = [
        comment("contado", "2026-09-09T12:00:00Z"),
        comment("borde", "2026-09-10T00:00:00Z"),
        comment("nuevo1", "2026-09-11T00:00:00Z"),
        comment("nuevo2", "2026-09-14T00:00:00Z"),
      ];
      fetchNewestSince.mockImplementation(async (_sub: string, listing: string) => ({
        items: listing === "comments" ? listed : [],
        reached: true,
      }));
      classifyComments.mockResolvedValue(new Map());
      const report = await runRefresh({ now: NOW });
      expect(report).toMatchObject({ viaReddit: true, gap: false, wrote: true });
      expect(rowOf("2026-09")).toMatchObject({ posts: 10, comments: 102, lexN: 102 });
      expect(rowOf("2026-09")?.lex.saturado).toBe(5);
      expect(savedState()).toMatchObject({
        coveredTo: utc("2026-09-14T00:00:00Z"),
        redditSince: utc("2026-09-10T00:00:00Z"),
        lastRunAt: NOW.toISOString(),
      });
    });

    it("rereads from the oldest unlabelled text, however old, without counting it again", async () => {
      store.loadState.mockResolvedValue({
        months: [row("2026-09", 100)],
        coveredTo: utc("2026-09-14T00:00:00Z"),
        redditSince: utc("2026-09-01T00:00:00Z"),
        retryFrom: utc("2026-09-03T00:00:00Z"),
      });
      fetchRange.mockRejectedValue(new ArcticUnavailableError("fetch failed"));
      redditLists([comment("sin-etiqueta", "2026-09-03T00:00:00Z")]);
      classifyComments.mockResolvedValue(new Map());
      await runRefresh({ now: NOW });
      expect(classifyComments.mock.calls[0][0]).toHaveLength(1);
      expect(rowOf("2026-09")?.comments).toBe(100);
      expect(savedState().retryFrom).toBe(utc("2026-09-03T00:00:00Z"));
    });

    it("a first run that dies after storing texts does not lose what it had not counted", async () => {
      let state: HarvestState = { months: [row("2026-09", 100)], lastRunAt: "2026-09-12T12:00:00Z" };
      let newest = utc("2026-09-10T00:00:00Z");
      store.loadState.mockImplementation(async () => state);
      store.saveState.mockImplementation(async (s: HarvestState) => void (state = s));
      store.latestTextUtc.mockImplementation(async () => newest);
      store.upsertTexts.mockImplementation(async (docs: unknown[]) => {
        newest = utc("2026-09-14T00:00:00Z");
        return docs.length;
      });
      fetchRange.mockRejectedValue(new ArcticUnavailableError("fetch failed"));
      redditLists([comment("a", "2026-09-11T00:00:00Z"), comment("b", "2026-09-14T00:00:00Z")]);
      const label = { rel: true, stance: -1, themes: [], ai: null, event: "ninguno" };
      classifyComments.mockResolvedValue(new Map([["a", label], ["b", label]]));
      store.recentRids.mockRejectedValueOnce(new Error("mongo"));
      await expect(runRefresh({ now: NOW })).rejects.toThrow("mongo");
      await runRefresh({ now: NOW });
      expect(state.months.find((r) => r.m === "2026-09")?.comments).toBe(102);
      store.saveState.mockReset();
      store.latestTextUtc.mockReset();
      store.upsertTexts.mockImplementation(async (d: unknown[]) => d.length);
    });

    it("starts from the newest stored text when the state has no covered point, and says there is a gap", async () => {
      store.loadState.mockResolvedValue({ months: [row("2026-09", 100)], lastRunAt: "2026-08-20T12:00:00Z" });
      store.latestTextUtc.mockResolvedValueOnce(utc("2026-09-01T00:00:00Z"));
      fetchRange.mockRejectedValue(new ArcticUnavailableError("fetch failed"));
      fetchNewestSince.mockResolvedValue({ items: [comment("c", "2026-09-08T00:00:00Z")], reached: false });
      classifyPosts.mockResolvedValue(new Map());
      classifyComments.mockResolvedValue(new Map());
      expect(await runRefresh({ now: NOW })).toMatchObject({ viaReddit: true, gap: true, wrote: true });
    });

    it("rebuilds every month Reddit filled once Arctic Shift is back", async () => {
      store.loadState.mockResolvedValue({
        months: [row("2026-06", 80), row("2026-07", 50)],
        redditSince: utc("2026-06-20T00:00:00Z"),
        coveredTo: utc("2026-09-14T00:00:00Z"),
      });
      const june = Array.from({ length: 90 }, (_, i) => comment(`j${i}`, "2026-06-21T00:00:00Z"));
      const july = Array.from({ length: 60 }, (_, i) => comment(`l${i}`, "2026-07-21T00:00:00Z"));
      fetchRange.mockImplementation(async (kind: string) => (kind === "comments" ? [...june, ...july] : []));
      classifyComments.mockResolvedValue(new Map());
      await runRefresh({ now: NOW });
      expect(fetchRange.mock.calls[0][1]).toBe(utc("2026-06-01T00:00:00Z"));
      expect(rowOf("2026-06")?.comments).toBe(90);
      expect(rowOf("2026-07")?.comments).toBe(60);
      expect(savedState().redditSince).toBeUndefined();
    });

    it("keeps a Reddit month that Arctic Shift has not caught up with", async () => {
      store.loadState.mockResolvedValue({
        months: [row("2026-09", 100)],
        redditSince: utc("2026-09-05T00:00:00Z"),
        coveredTo: utc("2026-09-14T00:00:00Z"),
      });
      fetchRange.mockImplementation(async (kind: string) =>
        kind === "comments" ? [comment("a", "2026-09-06T00:00:00Z"), comment("b", "2026-09-15T00:00:00Z")] : []
      );
      classifyComments.mockResolvedValue(new Map());
      await runRefresh({ now: NOW });
      // Sólo suma lo posterior a lo ya contado, y recién entonces corre la marca.
      expect(rowOf("2026-09")?.comments).toBe(101);
      expect(savedState()).toMatchObject({
        redditSince: utc("2026-09-05T00:00:00Z"),
        coveredTo: utc("2026-09-15T00:00:00Z"),
      });
    });

    it("keeps the covered point when Arctic Shift answers with the newest month empty", async () => {
      const kept = { months: [row("2026-08", 50), row("2026-09", 100)] };
      fetchRange.mockImplementation(async (kind: string) =>
        kind === "comments" ? [comment("a", "2026-08-24T00:00:00Z")] : []
      );
      classifyComments.mockResolvedValue(new Map());
      store.loadState.mockResolvedValue({ ...kept, coveredTo: utc("2026-09-14T00:00:00Z") });
      await runRefresh({ now: NOW });
      expect(rowOf("2026-09")?.comments).toBe(100);
      expect(savedState().coveredTo).toBe(utc("2026-09-14T00:00:00Z"));
      // Sin marca guardada tampoco se inventa una anterior al mes que quedó en pie.
      store.saveState.mockClear();
      store.loadState.mockResolvedValue(kept);
      await runRefresh({ now: NOW });
      expect(savedState().coveredTo).toBeUndefined();
    });

    it("stops going further back for a hole Arctic Shift never fills", async () => {
      store.loadState.mockResolvedValue({ months: [], redditSince: utc("2025-01-10T00:00:00Z") });
      fetchRange.mockResolvedValue([]);
      await runRefresh({ now: NOW });
      expect(fetchRange.mock.calls[0][1]).toBe(utc("2026-05-01T00:00:00Z"));
    });
  });

  it("never tolerates an outage without a known last good run", () => {
    expect(outageTolerated(undefined, NOW)).toBe(false);
    expect(outageTolerated("2026-09-09T12:00:00Z", NOW)).toBe(true);
  });

  it("refuses to run without a seeded state", async () => {
    store.loadState.mockResolvedValue(null);
    await expect(runRefresh({ now: NOW })).rejects.toThrow(/--seed/);
  });

  it("classifies only what is new and never stores an unlabelled text", async () => {
    fetchRange.mockImplementation(async (kind: string) =>
      kind === "posts"
        ? [
            // 1789000000 = 2026-09-10, dentro de los dos meses que cosecha una corrida del 2026-09-15.
            { id: "p1", created_utc: 1789000000, title: "No hay laburo", selftext: "", author: "pepe", permalink: "/r/CharruaDevs/comments/p1/x/" },
            { id: "p2", created_utc: 1789000100, title: "Duda con React", selftext: "" },
          ]
        : [{ id: "c1", link_id: "t3_p1", parent_id: "t3_p1", created_utc: 1789000200, body: "el mercado está muerto", author: "u" }]
    );
    store.knownRids.mockResolvedValue(new Set(["t3_p2"]));
    classifyPosts.mockResolvedValue(
      new Map([["p1", { rel: true, stance: -1, themes: ["busqueda"], ai: null, event: "busca", persona: "junior" }]])
    );
    classifyComments.mockResolvedValue(new Map());
    const report = await runRefresh({ now: NOW });
    expect(classifyPosts.mock.calls[0][0].map((p: { id: string }) => p.id)).toEqual(["p1"]);
    const stored = store.upsertTexts.mock.calls.flatMap((c) => c[0] as Array<Record<string, unknown>>);
    expect(stored.map((d) => d.rid)).toEqual(["t3_p1"]);
    // El autor SÍ se guarda desde que existe el ranking de /ranking-usuarios-charruadevs; lo que no
    // puede pasar es que salga texto por texto, y eso lo garantiza la proyección del buscador
    // (app/tests/unit/charruadevsSearch.test.ts), no este documento.
    expect(stored.map((d) => d.author)).toEqual(["pepe"]);
    expect(report.failed).toBe(1);
    const saved = store.saveState.mock.calls[0][0] as { months: Array<{ m: string; candidates: number }> };
    expect(saved.months.find((r) => r.m === "2026-09")?.candidates).toBe(1);
  });

  it("an empty harvest keeps the stored month rows", async () => {
    fetchRange.mockResolvedValue([]);
    await runRefresh({ now: NOW });
    const saved = store.saveState.mock.calls[0][0] as { months: Array<{ m: string; comments: number }> };
    expect(saved.months.find((r) => r.m === "2026-08")?.comments).toBe(99);
  });

  it("does not overwrite the board with a thin snapshot", async () => {
    fetchRange.mockResolvedValue([]);
    store.storedSnapshotTexts.mockResolvedValue(1000);
    const report = await runRefresh({ now: NOW });
    expect(report.wrote).toBe(false);
    expect(store.saveSnapshot).not.toHaveBeenCalled();
  });

  it("isThin only trips on a real drop", () => {
    expect(isThin(950, 1000)).toBe(false);
    expect(isThin(800, 1000)).toBe(true);
    expect(isThin(10, 0)).toBe(false);
  });
});
