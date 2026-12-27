import { describe, expect, it } from "vitest";
import { netYieldPct } from "../../classes/propertyyield/net";

describe("netYieldPct", () => {
  const home = { priceUsd: 100_000, rentUsd: 600, expensesUsd: 100, summerMarket: false };
  it("takes out the empty month, repairs and the withholding, over price plus buying costs", () => {
    // 600 x 11 x 0.895 = 5907; less 100 of expenses while empty and 500 of repairs; over 108,000.
    expect(netYieldPct(home)).toBeCloseTo(100 * 5307 / 108_000, 6);
  });
  it("counts two empty months where the summer has its own market", () => {
    expect(netYieldPct({ ...home, summerMarket: true })).toBeCloseTo(100 * (600 * 10 * 0.895 - 200 - 500) / 108_000, 6);
  });
  it("reads unknown expenses as none, and the advert is warned about apart", () => {
    expect(netYieldPct({ ...home, expensesUsd: null })).toBeCloseTo(100 * 5407 / 108_000, 6);
  });
});
