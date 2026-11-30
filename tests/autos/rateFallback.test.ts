import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { USD_UYU_FALLBACK_MAX_HOURS, previousUsdUyu } from "../../classes/autos/rateFallback";

const NOW = new Date("2026-11-30T07:43:00.000Z");
const hoursAgo = (hours: number): string => new Date(NOW.getTime() - hours * 3_600_000).toISOString();

describe("previousUsdUyu", () => {
  it("hands back the rate of a recent publication", () => {
    const generatedAt = hoursAgo(2);
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt }, NOW)).toEqual({ rate: 41.9, at: generatedAt });
    // The six-hour outage of 2026-11-30 is well inside the window.
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(7) }, NOW)?.rate).toBe(41.9);
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(USD_UYU_FALLBACK_MAX_HOURS) }, NOW)?.rate).toBe(41.9);
  });

  it("refuses a rate too old to stand in for today's", () => {
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(USD_UYU_FALLBACK_MAX_HOURS + 1) }, NOW)).toBeNull();
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(24 * 30) }, NOW)).toBeNull();
    // A custom window is honoured.
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(7) }, NOW, 6)).toBeNull();
  });

  it("refuses what is not a peso-dollar rate or has no usable date", () => {
    for (const usdUyu of [0, -1, 4.19, 4_190, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(previousUsdUyu({ usdUyu, generatedAt: hoursAgo(1) }, NOW), String(usdUyu)).toBeNull();
    }
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: "ayer" }, NOW)).toBeNull();
    // A publication dated ahead of the clock is a clock problem, not a fresher rate.
    expect(previousUsdUyu({ usdUyu: 41.9, generatedAt: hoursAgo(-3) }, NOW)).toBeNull();
    expect(previousUsdUyu(null, NOW)).toBeNull();
    expect(previousUsdUyu(undefined, NOW)).toBeNull();
  });
});

describe("the car job", () => {
  const source = fs.readFileSync(path.join(__dirname, "..", "..", "sync_autos.ts"), "utf8");

  it("tries the last publication before giving up, and still gives up without a rate", () => {
    const fetched = source.indexOf("await fetchUsdUyuRate()");
    const fallback = source.indexOf("previousUsdUyu(await loadCatalogMeta()");
    const refusal = source.indexOf("No current USD/UYU reference; keeping previous publication");
    expect(fetched).toBeGreaterThan(0);
    expect(fallback).toBeGreaterThan(fetched);
    expect(refusal).toBeGreaterThan(fallback);
  });
});
