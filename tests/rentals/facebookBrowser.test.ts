import fs from "fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Browser } from "puppeteer-core";
import { FacebookSessionError, scrollFacebookList } from "../../classes/facebook/browser";
import { facebookInstancePausedUntil, facebookInstances, facebookPauseFile } from "../../classes/facebook/instances";
import { marketplaceListUrl } from "../../classes/facebook/search";
import { FB_RENTALS_CATEGORY, readFacebookRentals } from "../../classes/rentals/sources/facebookBrowser";

vi.mock("../../classes/facebook/browser", async importOriginal => ({
  ...(await importOriginal<typeof import("../../classes/facebook/browser")>()),
  scrollFacebookList: vi.fn(),
  sleep: vi.fn(async () => undefined),
}));

const body = (...ids: string[]) => `for (;;);${JSON.stringify({ data: { edges: ids.map(id => ({ node: { listing: {
  id, marketplace_listing_title: "Alquiler apartamento", marketplace_listing_category_id: FB_RENTALS_CATEGORY,
  listing_price: { formatted_amount: "UYU20,000", amount: "20000.00" }, is_live: true,
} } })) } })}`;
/** A list that delivers `first` on load, then each scroll's batch. */
const list = (first: string[], ...batches: string[][]) => async (_browser: Browser, _url: string, options: Parameters<typeof scrollFacebookList>[2]) => {
  options.onText(body(...first));
  const initial = options.count();
  for (const batch of batches) options.onText(body(...batch));
  return { scrolls: batches.length, exhausted: true, satisfied: false, initial };
};
const browser = { disconnect: vi.fn() } as unknown as Browser;
const plan = (queries: string[]) => ({
  searches: queries.map(query => ({ location: "montevideo", query })), maxScrolls: 150, stagnantRounds: 10, maxDurationMs: 60_000, connect: async () => browser,
});

beforeEach(() => {
  vi.clearAllMocks();
  // A queued once-implementation a test did not consume must not leak into the next.
  vi.mocked(scrollFacebookList).mockReset();
});

describe("readFacebookRentals", () => {
  it("judges each search by its own cards, not by the run's union", async () => {
    // The second search re-delivers what the first had and then grows: it is not stalled.
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001", "1000002"], ["1000003"]))
      .mockImplementationOnce(list(["1000001"], ["1000002", "1000003"]));
    const read = await readFacebookRentals(plan(["alquiler", "alquiler casa"]));
    expect(read).toMatchObject({ lists: 2, stalled: 0, note: null });
    expect(read.cards.map(card => card.id)).toEqual(["1000001", "1000002", "1000003"]);
  });

  it("reads a category from its own list page, not as a text search", async () => {
    vi.mocked(scrollFacebookList).mockImplementation(list(["1000001"], ["1000002"]));
    await readFacebookRentals({
      ...plan([]), sort: "newest",
      searches: [{ location: "maldonado", query: "categoría", category: "propertyrentals" }, { location: "montevideo", query: "garantía" }],
    });
    expect(vi.mocked(scrollFacebookList).mock.calls.map(call => call[1])).toEqual([
      "https://www.facebook.com/marketplace/maldonado/propertyrentals?sortBy=creation_time_descend",
      "https://www.facebook.com/marketplace/montevideo/search?query=garant%C3%ADa&sortBy=creation_time_descend",
    ]);
    expect(marketplaceListUrl({ location: "salto", query: "", category: "propertyrentals" })).toBe("https://www.facebook.com/marketplace/salto/propertyrentals");
    expect(marketplaceListUrl({ location: "montevideo", query: "", category: "propertyrentals", params: { minPrice: 15000, maxPrice: 22000 } }, "newest"))
      .toBe("https://www.facebook.com/marketplace/montevideo/propertyrentals?minPrice=15000&maxPrice=22000&sortBy=creation_time_descend");
    // A list's own order wins over the run's.
    expect(marketplaceListUrl({ location: "salto", query: "", category: "propertyrentals", params: { radius: 40 }, sort: "relevance" }, "newest"))
      .toBe("https://www.facebook.com/marketplace/salto/propertyrentals?radius=40");
  });

  it("never ends the run on narrow lists that end on their first page", async () => {
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001"]))
      .mockImplementationOnce(list(["1000002"]))
      .mockImplementationOnce(list(["1000003"]))
      .mockImplementationOnce(list(["1000004"], ["1000005"]));
    const narrow = (location: string) => ({ location, query: "categoría local", category: "propertyrentals", narrow: true });
    const read = await readFacebookRentals({ ...plan([]), searches: [narrow("artigas"), narrow("trinidad"), narrow("durazno"), { location: "montevideo", query: "alquiler" }] });
    expect(scrollFacebookList).toHaveBeenCalledTimes(4);
    expect(read).toMatchObject({ lists: 4, stalled: 0, note: null });
  });

  it("stops scrolling a list that only re-delivers what the run already has, and says so", async () => {
    const ids = (from: number, count: number) => Array.from({ length: count }, (_, i) => String(1_000_000 + from + i));
    /** A list that honours the caller's `enough` after each scroll, like the real scroller. */
    const scrolling = (first: string[], ...batches: string[][]) =>
      async (_browser: Browser, _url: string, options: Parameters<typeof scrollFacebookList>[2]) => {
        options.onText(body(...first));
        const initial = options.count();
        let scrolls = 0;
        let satisfied = !!options.enough?.();
        for (const batch of batches) {
          if (satisfied) break;
          options.onText(body(...batch));
          scrolls++;
          satisfied = !!options.enough?.();
        }
        return { scrolls, exhausted: !satisfied, satisfied, initial };
      };
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(scrolling(ids(0, 10), ids(10, 10), ids(20, 10)))
      // The second list repeats the first one batch after batch, then would bring new cards.
      .mockImplementationOnce(scrolling(ids(0, 5), ids(5, 5), ids(10, 5), ids(15, 5), ids(100, 5)));
    const read = await readFacebookRentals({ ...plan(["alquiler", "alquiler casa"]), runNovelty: { rounds: 2, minNew: 1 } });
    expect(read).toMatchObject({ lists: 2, spent: 1, stalled: 0, fresh: [30, 0] });
    expect(read.cards).toHaveLength(30);
  });

  it("stops after two searches in a row that never loaded past their first page", async () => {
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001"], ["1000002"]))
      .mockImplementationOnce(list(["1000003"]))
      .mockImplementationOnce(list(["1000004"]))
      .mockImplementationOnce(list(["1000005"], ["1000006"]));
    const read = await readFacebookRentals(plan(["a", "b", "c", "d"]));
    expect(scrollFacebookList).toHaveBeenCalledTimes(3);
    expect(read).toMatchObject({ lists: 3, stalled: 2 });
    expect(read.note).toContain("dos búsquedas seguidas");
    // What was read before the throttle is kept.
    expect(read.cards).toHaveLength(4);
  });

  // 2026-10-15: from 05:2x every category list stopped at its first page for the day while text
  // searches loaded a thousand cards; the sweep stopped at its tenth list and lost every search after.
  it("skips the category lists Facebook stopped loading, and still reads the text searches", async () => {
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001"], ["1000002"])) // "alquiler"
      .mockImplementationOnce(list(["1000003"])) // a price band, stuck
      .mockImplementationOnce(list(["1000004"])) // the next band, stuck
      .mockImplementationOnce(list(["1000005"], ["1000006"])); // "garantía"
    const category = (query: string) => ({ location: "montevideo", query, category: "propertyrentals" });
    const read = await readFacebookRentals({
      ...plan([]),
      searches: [{ location: "montevideo", query: "alquiler" }, category("banda 1"), category("banda 2"), category("banda 3"), category("banda 4"), { location: "montevideo", query: "garantía" }],
    });
    expect(scrollFacebookList).toHaveBeenCalledTimes(4);
    expect(read).toMatchObject({ lists: 4, stalled: 2, skipped: 2, note: "Facebook dejó de cargar las listas de categoría; 2 salteadas" });
    expect(read.perSearch).toEqual([["1000001", "1000002"], ["1000003"], ["1000004"], [], [], ["1000005", "1000006"]]);
  });

  it("keeps reading every search after stalls when the caller needs each first page (retail)", async () => {
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001"], ["1000002"]))
      .mockImplementationOnce(list(["1000003"]))
      .mockImplementationOnce(list(["1000004"]))
      .mockImplementationOnce(list(["1000005"], ["1000006"]));
    const read = await readFacebookRentals({ ...plan(["a", "b", "c", "d"]), stopOnStalls: false });
    expect(scrollFacebookList).toHaveBeenCalledTimes(4);
    expect(read).toMatchObject({ lists: 4, stalled: 2, note: null });
    expect(read.perSearch).toEqual([["1000001", "1000002"], ["1000003"], ["1000004"], ["1000005", "1000006"]]);
  });

  it("retries a connection blip before falling back, and says why it gave up", async () => {
    vi.mocked(scrollFacebookList).mockImplementationOnce(list(["1000001"], ["1000002"]));
    const connect = vi.fn<() => Promise<Browser>>()
      .mockRejectedValueOnce(new Error("ECONNRESET"))
      .mockResolvedValueOnce(browser);
    const read = await readFacebookRentals({ ...plan(["a"]), connect });
    expect(connect).toHaveBeenCalledTimes(2);
    expect(read).toMatchObject({ lists: 1, unreachable: false });
    const down = await readFacebookRentals({ ...plan(["a"]), connect: async () => { throw new TypeError("fetch failed"); } });
    expect(down.note).toBe("navegador del perfil inaccesible (TypeError, 3 intentos)");
  });

  it("ends the run on a login page, keeping what it read; an unreachable browser reads nothing", async () => {
    vi.mocked(scrollFacebookList)
      .mockImplementationOnce(list(["1000001"], ["1000002"]))
      .mockRejectedValueOnce(new FacebookSessionError("la sesión de Facebook no es válida"));
    const read = await readFacebookRentals(plan(["a", "b", "c"]));
    expect(read).toMatchObject({ lists: 1, sessionLost: true });
    expect(read.cards).toHaveLength(2);
    expect(browser.disconnect).toHaveBeenCalled();
    // The wall paused the session for every reader; the owner restored it before the next run.
    const paused = facebookInstances().filter(instance => facebookInstancePausedUntil(instance) !== null);
    expect(paused).toHaveLength(1);
    fs.rmSync(facebookPauseFile(paused[0]!));
    const down = await readFacebookRentals({ ...plan(["a"]), connect: async () => { throw new Error("ECONNREFUSED"); } });
    expect(down).toMatchObject({ lists: 0, unreachable: true, cards: [] });
  });
});
