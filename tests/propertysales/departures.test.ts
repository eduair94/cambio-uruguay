import { describe, expect, it } from "vitest";
import type { ClosedCheck } from "../../classes/closedlistings/confirm";
import { changedSaleDepartures, judgeSaleDepartures, returnedSales, type StoredSale } from "../../classes/propertysales/departures";

const TODAY = "2026-12-30";
const sale = (number: string, over: Partial<StoredSale> = {}, listing: Partial<StoredSale["listing"]> = {}): StoredSale => ({
  id: `sale:infocasas:${number}`, firstSeen: "2026-09-10T06:00:00.000Z", lastSeen: "2026-11-20T06:00:00.000Z", ...over,
  listing: {
    source: "infocasas", title: "Apartamento en Pocitos", sellerName: "Acsa", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento",
    bedrooms: 2, price: { amount: 180_000, currency: "USD" }, publishedAt: "2026-08-30", ...listing,
  },
});
const answers = (...rows: [string, ClosedCheck["answer"], string][]) =>
  new Map(rows.map(([number, answer, at]) => [`infocasas:${number}`, { id: `infocasas:${number}`, answer, at }]));
const judge = (rows: StoredSale[], checks = answers()) => judgeSaleDepartures({ rows, checks, today: TODAY });

describe("a home for sale that left", () => {
  it("is on record only when its portal says the advert is down", () => {
    const checks = answers(["1940001", "down", "2026-12-26T10:00:00.000Z"], ["1940002", "up", "2026-12-26T10:00:00.000Z"], ["1940003", "unclear", "2026-12-26T10:00:00.000Z"]);
    const found = judge([sale("1940001"), sale("1940002", {}, { title: "Otro" }), sale("1940003", {}, { title: "Tercero" }), sale("1940004", {}, { title: "Cuarto" })], checks);
    expect(found).toEqual([{
      id: "sale:infocasas:1940001", outcome: "withdrawn", source: "infocasas", publishedAt: "2026-08-30", firstSeen: "2026-09-10", lastSeen: "2026-11-20", confirmedAt: "2026-12-26",
      title: "Apartamento en Pocitos", sellerName: "Acsa", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, price: 180_000, currency: "USD",
    }]);
  });

  it("does not believe an answer from before we last saw it, nor asks of one seen these days", () => {
    expect(judge([sale("1940001")], answers(["1940001", "down", "2026-11-10T10:00:00.000Z"]))).toEqual([]);
    expect(judge([sale("1940001", { lastSeen: "2026-12-29T06:00:00.000Z" })], answers(["1940001", "down", "2026-12-30T10:00:00.000Z"]))).toEqual([]);
  });

  it("was put up again when its publisher has the same home later", () => {
    const checks = answers(["1940001", "down", "2026-12-26T10:00:00.000Z"]);
    const again = sale("1940002", { firstSeen: "2026-11-22T06:00:00.000Z", lastSeen: "2026-12-29T06:00:00.000Z" }, { price: { amount: 170_000, currency: "USD" } });
    expect(judge([sale("1940001"), again], checks)[0]).toMatchObject({ outcome: "republished" });
    // Two homes of one publisher that were up at once are two homes.
    expect(judge([sale("1940001"), sale("1940002", { firstSeen: "2026-09-01T06:00:00.000Z", lastSeen: "2026-12-29T06:00:00.000Z" })], checks)[0]).toMatchObject({ outcome: "withdrawn" });
    // Nobody's name: the words alone tie no two homes.
    expect(judge([sale("1940001", {}, { sellerName: "" }), sale("1940002", { firstSeen: "2026-11-22T06:00:00.000Z", lastSeen: "2026-12-29T06:00:00.000Z" }, { sellerName: "" })], checks)[0])
      .toMatchObject({ outcome: "withdrawn" });
  });

  it("came back when we see it on offer after its departure", () => {
    const known = (outcome: "withdrawn" | "returned") => new Map([["sale:infocasas:1940001", { id: "sale:infocasas:1940001", outcome, lastSeen: "2026-11-20" }]]);
    const seen = sale("1940001", { lastSeen: "2026-12-29T06:00:00.000Z" });
    expect(returnedSales([seen, sale("1940002", { lastSeen: "2026-12-29T06:00:00.000Z" })], known("withdrawn"))).toEqual(["sale:infocasas:1940001"]);
    expect(returnedSales([seen], known("returned"))).toEqual([]);
    expect(returnedSales([sale("1940001")], known("withdrawn"))).toEqual([]);
  });

  it("writes what is new or changed, and never takes a republication back", () => {
    const [found] = judge([sale("1940001")], answers(["1940001", "down", "2026-12-26T10:00:00.000Z"]));
    const known = (outcome: "withdrawn" | "republished", lastSeen = "2026-11-20") => new Map([[found!.id, { id: found!.id, outcome, lastSeen }]]);
    expect(changedSaleDepartures([found!], new Map())).toHaveLength(1);
    expect(changedSaleDepartures([found!], known("withdrawn"))).toHaveLength(0);
    expect(changedSaleDepartures([found!], known("republished"))).toHaveLength(0);
    expect(changedSaleDepartures([{ ...found!, outcome: "republished" }], known("withdrawn"))).toHaveLength(1);
    // It came back and left again.
    expect(changedSaleDepartures([found!], known("republished", "2026-10-01"))).toHaveLength(1);
  });
});
