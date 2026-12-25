import { describe, expect, it } from "vitest";
import { editionOf, mergeEditions } from "../../classes/bcurates/history";
import { BASELINE_TABLE, baselineTable, validateTable } from "../../classes/bcurates/table";

const EDITIONS = mergeEditions([]);

describe("the caps kept month by month", () => {
  it("every edition closes with the law and goes once, oldest first", () => {
    for (const { source, ...table } of EDITIONS) expect(validateTable({ ...table, asOf: null, sources: [source] }), table.vigenteDesde).toEqual({ ok: true, problems: [] });
    const days = EDITIONS.map(({ vigenteDesde }) => vigenteDesde);
    expect(days).toEqual([...new Set(days)].sort());
  });

  it("no month is missing since February 2026, and December matches the table a person read", () => {
    expect(EDITIONS.filter(({ vigenteDesde }) => vigenteDesde.startsWith("2026"))).toHaveLength(11);
    const december = EDITIONS.find(({ vigenteDesde }) => vigenteDesde === "2026-12-01")!;
    const byKey = (rows: typeof december.rows) => rows.map(({ bracket, cortoPlazo, media, tope }) => [bracket, cortoPlazo, media, tope].join("|")).sort();
    expect(byKey(december.rows)).toEqual(byKey(BASELINE_TABLE.rows));
    expect(byKey(december.discountRows)).toEqual(byKey(BASELINE_TABLE.discountRows!));
  });

  it("adds the months the job keeps, and the versioned link of a known month wins", () => {
    const february = editionOf({ ...baselineTable(), vigenteDesde: "2027-02-01" })!;
    const december = editionOf(baselineTable())!;
    const merged = mergeEditions([february, { ...december, source: { label: "x", url: "https://x" } }]);
    expect(merged).toHaveLength(EDITIONS.length + 1);
    expect(merged.at(-1)).toEqual(february);
    expect(merged.find(({ vigenteDesde }) => vigenteDesde === "2026-12-01")!.source.url).toContain("seggco26230");
  });

  it("half a table is not an edition", () => {
    expect(editionOf({ ...baselineTable(), discountRows: undefined })).toBeNull();
  });
});
