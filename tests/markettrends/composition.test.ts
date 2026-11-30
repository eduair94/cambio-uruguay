import { describe, expect, it } from "vitest";
import { mixAdjusted } from "../../classes/markettrends/composition";
import type { DayValue } from "../../classes/markettrends/types";

const day = (i: number): string => `2026-10-${String(i).padStart(2, "0")}`;

describe("mixAdjusted (mediana ajustada por composición)", () => {
  it("weights stay at the base day: a child whose n jumps does not move the value", () => {
    const a: DayValue[] = Array.from({ length: 10 }, (_, i) => ({ d: day(i + 1), v: 100, n: 10 }));
    const b: DayValue[] = Array.from({ length: 10 }, (_, i) => ({ d: day(i + 1), v: 200, n: i + 1 >= 5 ? 300 : 30 }));
    const out = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "b", points: b },
      ],
      day(1),
      day(10),
    );
    expect(out).toHaveLength(10);
    for (const p of out) expect(p.v).toBeCloseTo(175, 10);
    expect(out[0]!.n).toBe(40);
    expect(out[6]!.n).toBe(310);
  });

  it("a day whose present children weigh < 70 % of the base has no point", () => {
    const a: DayValue[] = Array.from({ length: 5 }, (_, i) => ({ d: day(i + 1), v: 100, n: 10 }));
    const b: DayValue[] = Array.from({ length: 5 }, (_, i) => ({ d: day(i + 1), v: 200, n: 30 })).filter((p) => p.d !== day(3));
    const out = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "b", points: b },
      ],
      day(1),
      day(5),
    );
    expect(out.map((p) => p.d)).toEqual([day(1), day(2), day(4), day(5)]);
  });

  it("renormalizes over the present children when they weigh enough", () => {
    const a: DayValue[] = [
      { d: day(1), v: 100, n: 10 },
      { d: day(2), v: 100, n: 10 },
    ];
    const b: DayValue[] = [
      { d: day(1), v: 200, n: 30 },
      { d: day(2), v: 210, n: 30 },
    ];
    const c: DayValue[] = [{ d: day(1), v: 400, n: 5 }];
    const out = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "b", points: b },
        { key: "c", points: c },
      ],
      day(1),
      day(2),
    );
    // Day 2: c missing, a + b weigh 40/45 ≥ 0.7, so (10·100 + 30·210)/40.
    expect(out[1]!.v).toBeCloseTo((10 * 100 + 30 * 210) / 40, 10);
    expect(out[1]!.n).toBe(40);
  });

  it("a child absent on the base day gets weight 0, and days outside the window are ignored", () => {
    const a: DayValue[] = [
      { d: "2026-09-30", v: 999, n: 99 },
      { d: day(1), v: 100, n: 10 },
      { d: day(2), v: 100, n: 10 },
      { d: day(3), v: 100, n: 10 },
    ];
    const late: DayValue[] = [
      { d: day(2), v: 500, n: 50 },
      { d: day(3), v: 500, n: 50 },
    ];
    const out = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "late", points: late },
      ],
      day(1),
      day(3),
    );
    expect(out.map((p) => p.v)).toEqual([100, 100, 100]);
    expect(out.map((p) => p.n)).toEqual([10, 10, 10]);
  });

  it("empty and unusable inputs give no points", () => {
    expect(mixAdjusted([], day(1), day(3))).toEqual([]);
    expect(mixAdjusted([{ key: "a", points: [{ d: day(1), v: Number.NaN, n: 10 }] }], day(1), day(3))).toEqual([]);
  });
});
