import { describe, expect, it } from "vitest";
import { mergeEditions } from "../../classes/bcurates/history";
import { legalCaps } from "../../classes/bcurates/table";
import { withArchive } from "../../classes/loans/archive";
import archived from "../../classes/loans/archivedRates.json";
import { lenderIds } from "../../classes/loans/catalog";
import { areLegalCaps } from "../../classes/loans/reading";
import type { HistoryEntry } from "../../classes/loans/store";

const ARCHIVE = Object.entries(archived as Record<string, HistoryEntry[]>);

describe("what lenders charged before the weekly reading", () => {
  it("goes before what the job read, and a lender with only one of the two keeps it", () => {
    const [old, recent] = ["2024-04-23", "2026-12-25"].map(date => ({ date, teaPct: 35, teaMaxPct: 69, source: "https://x.uy" }));
    expect(withArchive({ a: [recent!], b: [recent!] }, { a: [old!], c: [old!] })).toEqual({ a: [old, recent], b: [recent], c: [old] });
  });

  it.each(ARCHIVE)("%s: in order, before the first weekly reading, each figure with the copy it was read in", (id, entries) => {
    expect(lenderIds()).toContain(id);
    const dates = entries.map(({ date }) => date);
    expect(dates).toEqual([...new Set(dates)].sort());
    expect(dates.at(-1)! < "2026-12-24").toBe(true);
    for (const { date, teaPct, teaMaxPct, source } of entries) {
      expect(source).toMatch(new RegExp(`^https://web\\.archive\\.org/web/${date.replaceAll("-", "")}\\d*/https://`));
      expect(teaMaxPct === null || teaMaxPct > teaPct).toBe(true);
    }
  });

  it("none of them is a table of legal maximums", () => {
    const caps = mergeEditions([]).map(legalCaps);
    for (const [id, entries] of ARCHIVE) for (const entry of entries) expect(areLegalCaps(entry, caps), `${id} ${entry.date}`).toBe(false);
  });
});
