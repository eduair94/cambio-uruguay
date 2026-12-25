import { describe, expect, it } from "vitest";
import { emptyBook, noteConditions } from "../../classes/loantiers/conditions";
import type { LenderFactPatch } from "../../classes/loantiers/types";

const LENDERS = [{ id: "oca", name: "OCA", website: "https://oca.uy", sourceUrl: "https://oca.uy/prestamos/" }];
const run = (readings: [string, Partial<LenderFactPatch>][]) =>
  readings.reduce((book, [date, facts]) => noteConditions(book, [{ id: "oca", sourceUrl: "https://oca.uy/prestamos/", ...facts }], LENDERS, date), emptyBook());

describe("a change of conditions", () => {
  it("counts when two readings in a row say it, from the day of the first", () => {
    const { log } = run([["2026-11-29", { maxTermMonths: 36 }], ["2026-12-06", { maxTermMonths: 36 }], ["2026-12-13", { maxTermMonths: 60 }], ["2026-12-20", { maxTermMonths: 60 }]]);
    expect(log).toEqual([{ date: "2026-12-13", id: "oca", name: "OCA", condition: "maxTermMonths", before: 36, after: 60, sourceUrl: "https://oca.uy/prestamos/" }]);
  });

  it("one odd reading leaves no trace", () => {
    const { log, known } = run([["2026-11-29", { originationFee: false }], ["2026-12-06", { originationFee: false }], ["2026-12-13", { originationFee: true }], ["2026-12-20", { originationFee: false }], ["2026-12-27", { originationFee: true }]]);
    expect(log).toEqual([]);
    expect(known.oca!.originationFee).toEqual({ value: false, next: { value: true, date: "2026-12-27" } });
  });

  it("the first value needs its second reading too: a misread one is not a «before»", () => {
    const { log, known } = run([["2026-12-06", { maxTermMonths: 36 }], ["2026-12-13", { maxTermMonths: 60 }], ["2026-12-20", { maxTermMonths: 60 }]]);
    expect(log).toEqual([]);
    expect(known.oca!.maxTermMonths).toEqual({ value: 60 });
  });

  it("a week without the fact does not break the pair, and «desconocido» is not a value", () => {
    const { log } = run([["2026-11-29", { clearing: "no" }], ["2026-12-06", { clearing: "no" }], ["2026-12-13", { clearing: "si" }], ["2026-12-20", { clearing: "desconocido" }], ["2026-12-27", { clearing: "si" }]]);
    expect(log).toMatchObject([{ date: "2026-12-13", before: "no", after: "si" }]);
  });
});
