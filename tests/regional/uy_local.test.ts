import { describe, expect, it } from "vitest";
import { buildUyQuotes, median, withLastBcuClose, type LocalRateRow } from "../../classes/regional/sources/uy_local";

const row = (origin: string, code: string, buy: number, sell: number, type = ""): LocalRateRow => ({
  origin,
  code,
  type,
  buy,
  sell,
});

describe("buildUyQuotes", () => {
  it("publishes the best price in the market, not its average", () => {
    const quotes = buildUyQuotes([
      row("cambio_a", "USD", 39.5, 41.4),
      row("cambio_b", "USD", 40, 40.6),
      row("cambio_c", "USD", 39.8, 41.2),
    ]);
    const usd = quotes.find((quote) => quote.id === "UY:casas:USDUYU")!;
    expect(usd.buy).toBe(40);
    expect(usd.sell).toBe(40.6);
    expect(usd.sample).toBe(3);
  });

  it("does not let a frozen board or one past its band set the best price", () => {
    // The board of 2026-12-22: the cheapest ask had not moved since July and undercut the best live
    // bid, so the pair crossed by 4,5 % and the validator threw the whole row away.
    const live = Array.from({ length: 10 }, (_, i) => row(`casa_${i}`, "USD", 40.5 + i / 100, 42.6 + i / 100));
    const quotes = buildUyQuotes([
      ...live,
      { ...row("cambio_quieta", "USD", 37.15, 39.55), frozen: true },
      row("cambio_generosa", "USD", 47, 53),
    ]);
    const usd = quotes.find((quote) => quote.id === "UY:casas:USDUYU")!;
    expect(usd.buy).toBe(40.59);
    expect(usd.sell).toBe(42.6);
    expect(usd.sample).toBe(12);
  });

  it("drops a board quoting a multiple of the market and keeps the honest ones", () => {
    // Roughly half the casas that print a peso-argentino price do not trade it
    // and leave the sign up for months; one was live at eleven times the market.
    const quotes = buildUyQuotes([
      row("cambio_a", "ARS", 0.02, 0.035),
      row("cambio_b", "ARS", 0.0247, 0.033),
      row("cambio_c", "ARS", 0.021, 0.03),
      row("cambio_junk", "ARS", 0.01, 0.25),
    ]);
    const ars = quotes.find((quote) => quote.id === "UY:casas:ARSUYU")!;
    expect(ars.sell).toBe(0.03);
    expect(ars.buy).toBe(0.0247);
    expect(ars.sample).toBe(3);
  });

  it("judges each side against its own median, never against the other's", () => {
    // The peso's market spread is enormous (bid 0,02 against ask 0,05).
    // Measuring bids against the ask median leaves the row with no bids at all.
    const quotes = buildUyQuotes([
      row("cambio_a", "ARS", 0.02, 0.05),
      row("cambio_b", "ARS", 0.021, 0.048),
      row("cambio_c", "ARS", 0.0247, 0.052),
    ]);
    const ars = quotes.find((quote) => quote.id === "UY:casas:ARSUYU")!;
    expect(ars.buy).toBe(0.0247);
    expect(ars.sample).toBe(3);
  });

  it("never mixes the BCU reference into the casa prices", () => {
    const quotes = buildUyQuotes([row("cambio_a", "USD", 39.5, 41.4), row("bcu", "USD", 40.182, 40.182, "BILLETE")]);
    const casas = quotes.find((quote) => quote.id === "UY:casas:USDUYU")!;
    const bcu = quotes.find((quote) => quote.id === "UY:bcu:USDUYU")!;
    expect(casas.buy).toBe(39.5);
    expect(bcu.avg).toBe(40.182);
    expect(bcu.kind).toBe("official");
  });

  it("names the BCU's cash quote when it publishes the same value under three types", () => {
    const quotes = buildUyQuotes([
      row("bcu", "USD", 40.182, 40.182, "PROMED.FONDO"),
      row("bcu", "USD", 40.182, 40.182, "BILLETE"),
      row("bcu", "USD", 40.182, 40.182, "CABLE"),
    ]);
    expect(quotes.find((quote) => quote.id === "UY:bcu:USDUYU")).toBeTruthy();
  });

  it("ignores wholesale quote types the public cannot transact at", () => {
    const quotes = buildUyQuotes([row("cambio_a", "USD", 39.5, 41.4), row("cambio_b", "USD", 40.9, 40.95, "INTERBANCARIO")]);
    const usd = quotes.find((quote) => quote.id === "UY:casas:USDUYU")!;
    expect(usd.buy).toBe(39.5);
    expect(usd.sample).toBe(1);
  });

  it("returns nothing for a currency no casa quotes", () => {
    expect(buildUyQuotes([row("cambio_a", "USD", 39.5, 41.4)]).some((quote) => quote.quote === "PYG")).toBe(false);
  });

  it("survives an empty board", () => {
    expect(buildUyQuotes([])).toEqual([]);
  });
});

describe("withLastBcuClose", () => {
  const FRIDAY = "2026-12-19T02:59:59.999Z";
  const board = [row("cambio_a", "USD", 41.4, 41.86), row("bcu", "UI", 6.74, 6.74)];
  // Monday before the close: Sunday and Saturday have no dollar either.
  const loader = (asked: number[]) => async (daysAgo: number) => {
    asked.push(daysAgo);
    return {
      rows: daysAgo === 3 ? [row("cambio_a", "USD", 40, 42), row("bcu", "USD", 41.524, 41.524, "BILLETE")] : [],
      closedAt: FRIDAY,
    };
  };

  it("carries the last published close, dated on its own day, and nothing else of that day", async () => {
    const asked: number[] = [];
    const rows = await withLastBcuClose(board, loader(asked));
    expect(asked).toEqual([1, 2, 3]);
    expect(rows).toHaveLength(3);
    const quotes = buildUyQuotes(rows);
    expect(quotes.find((quote) => quote.id === "UY:bcu:USDUYU")).toMatchObject({ avg: 41.524, updatedAt: FRIDAY });
    expect(quotes.find((quote) => quote.id === "UY:casas:USDUYU")).toMatchObject({ buy: 41.4, sell: 41.86 });
  });

  it("does not look back once today's dollar is out, nor over a board that could not be read", async () => {
    const asked: number[] = [];
    const today = [...board, row("bcu", "USD", 41.413, 41.413, "BILLETE")];
    expect(await withLastBcuClose(today, loader(asked))).toBe(today);
    expect(await withLastBcuClose([], loader(asked))).toEqual([]);
    expect(asked).toEqual([]);
  });

  it("gives up after a week: then the silence is the news", async () => {
    const rows = await withLastBcuClose(board, async () => ({ rows: [], closedAt: FRIDAY }));
    expect(rows).toBe(board);
  });
});

describe("median", () => {
  it("averages the middle pair on an even-length list", () => {
    expect(median([1, 2, 3, 4])).toBe(2.5);
  });

  it("ignores non-positive and non-finite values", () => {
    expect(median([0, -1, Number.NaN, 5, 7])).toBe(6);
    expect(median([])).toBeNull();
  });
});
