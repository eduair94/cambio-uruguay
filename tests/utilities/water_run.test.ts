import { readFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { fetchOsePage, runWaterHarvest } from "../../classes/utilities/water/run";
import type { WaterNotice } from "../../classes/utilities/water/parse";

const page = readFileSync(join(__dirname, "fixtures", "ose_list.html"), "utf8");
const empty = "<html><div class=\"view-content\"></div></html>";
function memory() {
  const stored: WaterNotice[] = [];
  return { stored, store: { async upsert(notices: WaterNotice[]) { stored.push(...notices); } } };
}

describe("runWaterHarvest", () => {
  it("reads the newest pages and stops at the first empty one", async () => {
    const db = memory();
    const seen: number[] = [];
    const result = await runWaterHarvest({ store: db.store, pages: 5, delayMs: 0,
      fetchPage: async number => { seen.push(number); return number < 2 ? page : empty; } });
    expect(seen).toEqual([0, 1, 2]);
    expect(result).toMatchObject({ pages: 3, notices: 8, total: 11363 });
    expect(db.stored).toHaveLength(8);
  });

  it("fails when the first page no longer parses", async () => {
    const db = memory();
    await expect(runWaterHarvest({ store: db.store, delayMs: 0, fetchPage: async () => empty })).rejects.toThrow("layout");
    expect(db.stored).toEqual([]);
  });

  it("walks the whole archive in backfill mode", async () => {
    const db = memory();
    const small = page.replace("de 11363 resultados", "de 25 resultados");
    const seen: number[] = [];
    await runWaterHarvest({ store: db.store, pages: "all", delayMs: 0, fetchPage: async number => { seen.push(number); return small; } });
    expect(seen).toEqual([0, 1, 2]);
  });
});

describe("fetchOsePage", () => {
  afterEach(() => vi.unstubAllGlobals());
  const answers = (...list: Array<() => Response>) => {
    const fetchMock = vi.fn(async () => list[Math.min(fetchMock.mock.calls.length, list.length) - 1]!());
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  };
  it("rides out a dropped connection and a 503 before giving the day up", async () => {
    const fetchMock = answers(() => { throw new TypeError("fetch failed"); }, () => new Response("", { status: 503 }), () => new Response(page));
    await expect(fetchOsePage(0, { pausesMs: [0, 0, 0] })).resolves.toBe(page);
    expect(fetchMock).toHaveBeenCalledTimes(3);
  });
  it("does not insist on a 404", async () => {
    const fetchMock = answers(() => new Response("", { status: 404 }));
    await expect(fetchOsePage(0, { pausesMs: [0, 0, 0] })).rejects.toThrow("OSE HTTP 404");
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });
});
