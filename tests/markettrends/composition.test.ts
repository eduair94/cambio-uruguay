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

  it("base = first day with the most children; a child absent that day weighs 0; out-of-window days ignored", () => {
    const a: DayValue[] = [
      { d: "2026-09-30", v: 999, n: 99 },
      { d: day(1), v: 100, n: 10 },
      { d: day(2), v: 100, n: 10 },
      { d: day(3), v: 100, n: 10 },
    ];
    const b: DayValue[] = [1, 2, 3].map((i) => ({ d: day(i), v: 300, n: 30 }));
    const late: DayValue[] = [
      { d: day(2), v: 500, n: 5 },
      { d: day(3), v: 500, n: 5 },
    ];
    const out = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "b", points: b },
        { key: "late", points: late },
      ],
      day(1),
      day(3),
    );
    // Base day = day 2, the first with all three children; weights 10 / 30 / 5.
    expect(out.map((p) => p.d)).toEqual([day(1), day(2), day(3)]);
    expect(out[1]!.v).toBeCloseTo((10 * 100 + 30 * 300 + 5 * 500) / 45, 10);
    // Day 1 (late missing) renormalizes over a + b: 40/45 ≥ 0.7.
    expect(out[0]!.v).toBeCloseTo((10 * 100 + 30 * 300) / 40, 10);
    const lone = mixAdjusted(
      [
        { key: "a", points: a },
        { key: "b", points: b.filter((p) => p.d !== day(3)) },
        { key: "ghost", points: [{ d: day(3), v: 1, n: 1 }] },
      ],
      day(1),
      day(3),
    );
    // Days 1 and 2 have two children, day 3 has two as well (a + ghost): base = day 1, ghost weighs 0.
    expect(lone.map((p) => p.d)).toEqual([day(1), day(2)]);
    expect(lone[0]!.n).toBe(40);
  });

  it("a thin first day with only a small child does not redefine the aggregate", () => {
    const big: DayValue[] = [2, 3, 4, 5].map((i) => ({ d: day(i), v: 100, n: 1000 }));
    const small: DayValue[] = [1, 2, 3, 4, 5].map((i) => ({ d: day(i), v: 50, n: 40 }));
    const out = mixAdjusted(
      [
        { key: "big", points: big },
        { key: "small", points: small },
      ],
      day(1),
      day(5),
    );
    // Base = day 2 (both present). Day 1 has only 40/1040 of the base weight: no point, instead of
    // the whole window becoming "small" under the aggregate's label.
    expect(out.map((p) => p.d)).toEqual([day(2), day(3), day(4), day(5)]);
    for (const p of out) expect(p.v).toBeCloseTo((1000 * 100 + 40 * 50) / 1040, 10);
    expect(out[0]!.n).toBe(1040);
  });

  it("empty and unusable inputs give no points", () => {
    expect(mixAdjusted([], day(1), day(3))).toEqual([]);
    expect(mixAdjusted([{ key: "a", points: [{ d: day(1), v: Number.NaN, n: 10 }] }], day(1), day(3))).toEqual([]);
  });
});
