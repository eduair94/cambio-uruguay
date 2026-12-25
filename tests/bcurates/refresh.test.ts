import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { parseBcuText } from "../../classes/bcurates/parse";
import { refreshBcuRates } from "../../classes/bcurates/refresh";
import { baselineTable, inForce, validateTable } from "../../classes/bcurates/table";
import { debtReliefOf } from "../../classes/debt/caps";

// The BCU published in December the table that takes effect on January 1st.
const TEXT = readFileSync(join(__dirname, "fixtures", "tasas-medias-2027-01.txt"), "utf8");
const JANUARY = parseBcuText(TEXT).table!;
const refreshOn = (previous: Parameters<typeof refreshBcuRates>[0], now: string) => refreshBcuRates(previous, now, async () => TEXT);

describe("the table published before it takes effect", () => {
  it("reads the January document whole and proves it against the law", () => {
    expect(JANUARY.vigenteDesde).toBe("2027-01-01");
    expect(validateTable(JANUARY)).toEqual({ ok: true, problems: [] });
  });

  it("waits next to the one in force and replaces it on its day", () => {
    const stored = { ...baselineTable(), upcoming: JANUARY };
    expect(inForce(stored, "2026-12-31").vigenteDesde).toBe("2026-12-01");
    expect(inForce(stored, "2027-01-01").vigenteDesde).toBe("2027-01-01");
    expect(inForce(baselineTable(), "2027-01-01").vigenteDesde).toBe("2026-12-01");
  });
});

describe("the daily run", () => {
  const DECEMBER = "2026-12-24T12:28:00.000Z";

  it("keeps the table in force and stores the next one beside it, once", async () => {
    const first = await refreshOn(baselineTable(), DECEMBER);
    expect(first).toMatchObject({ updated: true, problems: [] });
    expect(first.table).toMatchObject({ vigenteDesde: "2026-12-01", asOf: DECEMBER, upcoming: { vigenteDesde: "2027-01-01" } });
    const second = await refreshOn(first.table, "2026-12-25T12:28:00.000Z");
    expect(second.updated).toBe(false);
    expect(second.table).toEqual({ ...first.table, asOf: "2026-12-25T12:28:00.000Z", upcoming: { ...first.table.upcoming, asOf: "2026-12-25T12:28:00.000Z" } });
  });

  it("from its day on it is the only one", async () => {
    const { table } = await refreshOn(inForce({ ...baselineTable(), upcoming: JANUARY }, "2027-01-01"), "2027-01-01T12:28:00.000Z");
    expect(table).toMatchObject({ vigenteDesde: "2027-01-01" });
    expect(table.upcoming).toBeUndefined();
  });

  // What production had stored on 2026-12-24: January, without payroll columns, already in the main place.
  it("a table stored before its day steps aside for the one in force", async () => {
    const { discountRows: _, ...old } = JANUARY;
    expect(inForce(old, "2026-12-31")).toEqual(baselineTable());
    const { table, updated } = await refreshOn(old, DECEMBER);
    expect(updated).toBe(true);
    expect(table).toMatchObject({ vigenteDesde: "2026-12-01", upcoming: { vigenteDesde: "2027-01-01" } });
    expect(table.upcoming!.discountRows).toHaveLength(4);
    expect(debtReliefOf(inForce(table, "2026-12-31")).usuryCaps[1]!.topeTasa).toBe(154.5505);
    expect(debtReliefOf(inForce(table, "2027-01-01")).usuryCaps[1]!.topeTasa).toBe(164.0055);
  });

  it("a document that does not arrive changes nothing", async () => {
    const before = baselineTable();
    const { table, updated } = await refreshBcuRates(before, DECEMBER, async () => "");
    expect([table, updated]).toEqual([before, false]);
  });
});

describe("GET /debt-relief", () => {
  it("takes caps, averages and quarter from the same table", () => {
    const { usuryCaps, periodo, vigenteDesde, updated } = debtReliefOf({ ...JANUARY, asOf: "2027-01-01T09:28:00.000Z" });
    expect(usuryCaps.map(({ tasaMedia, topeTasa, topeMora }) => [tasaMedia, topeTasa, topeMora])).toEqual([
      [19.14, 29.667, 34.452],
      [105.81, 164.0055, 190.458],
    ]);
    expect([periodo, vigenteDesde]).toEqual(["setiembre–noviembre de 2026", "2027-01-01"]);
    expect(updated).toHaveLength(4);
  });

  it("falls back whole, never half, when the stored table has no payroll columns", () => {
    const { discountRows: _, ...old } = JANUARY;
    expect(debtReliefOf(old)).toEqual(debtReliefOf(null));
    expect(debtReliefOf(null)).toMatchObject({ vigenteDesde: "2026-12-01", asOf: null, updated: [] });
  });
});
