// Uruguay — this site's own board.
//
// The regional comparison is only worth anything if Uruguay is on it with the
// same rigour as its neighbours, and Uruguay is the one country where we are not
// reading somebody else's summary: we scrape ~46 casas every five minutes. So
// the UY row is built from our own rows, not from a third-party aggregate.
//
// Two rules, both learned from `/dolar-blue-hoy`:
//
//   * The public price is the BEST price, not an average — a comparator that
//     reports the mean of a market it has already ranked is throwing away the
//     only thing it knows better than anyone else. `buy` is the highest a casa
//     pays, `sell` the lowest a casa charges; they usually come from DIFFERENT
//     casas, which is exactly what somebody comparing routes should see. It also
//     means the row can cross — measured on the live board, the best dollar bid
//     (40,00) sat ABOVE the cheapest ask (39,55, a small casa with a wide
//     spread). That is a real, observable state of a fragmented market, so the
//     validator tolerates a slightly negative spread on principle rather than
//     discarding the row as malformed.
//   * The non-USD boards are mostly stale signage. Of the ~39 casas that print a
//     peso-argentino price, roughly half are off by multiples: they do not trade
//     the currency and leave the sign up for months. So every currency is
//     filtered against the MEDIAN of the casas quoting it before a best price is
//     taken. The median is the market; a board 40% away from it is not a
//     competitive offer, it is an unmaintained sign.
//
// The BCU's official rate rides along as a separate, clearly-official row —
// never mixed into the casa numbers, because nobody can transact at it.
import { isPublicRate, BCU_ORIGIN } from "../../rate_source";
import { offMarketSide } from "../../market_outlier";
import { makeQuote } from "../quote";
import type { RegionalQuote, RegionalSourceMeta } from "../types";

export const meta: RegionalSourceMeta = {
  id: "uy_local",
  name: "cambio-uruguay.com",
  country: "UY",
  url: "https://cambio-uruguay.com/",
  access: "api",
  publisher: "market-data",
  covers: "El mejor precio de mostrador entre ~46 casas de cambio uruguayas, más la cotización oficial del BCU. Datos propios, actualizados cada 5 minutos.",
};

/** Minimal row shape: whatever `cambio_info.get_data()` returns. */
export interface LocalRateRow {
  origin?: string;
  code: string;
  type?: string;
  buy: number;
  sell: number;
  /** Today's rows only: this board has not moved for days (classes/frozen_marks.ts). */
  frozen?: boolean;
  /** Set on a row carried over from an earlier day: when it was in force. */
  observedAt?: string;
}

const isBcuDollar = (row: LocalRateRow): boolean =>
  row.origin === BCU_ORIGIN && String(row.code || "").toUpperCase() === "USD" && row.sell > 0;

/** A long weekend plus Carnival: past this, the BCU not publishing is news and the board says so. */
const BCU_LOOKBACK_DAYS = 7;

/**
 * The BCU publishes the dollar when the market closes, so from midnight until that afternoon the
 * day's board has its UI and its UR but no dollar, and Uruguay was the only country on the page
 * with a dash where the others print their last fixing. Carry over the last close the BCU did
 * publish, dated on its own day: the history is keyed by that date, so nothing is invented for today.
 */
export async function withLastBcuClose(
  rows: LocalRateRow[],
  loadDay: (daysAgo: number) => Promise<{ rows: LocalRateRow[]; closedAt: string }>
): Promise<LocalRateRow[]> {
  if (!rows.length || rows.some(isBcuDollar)) return rows;
  for (let daysAgo = 1; daysAgo <= BCU_LOOKBACK_DAYS; daysAgo++) {
    const { rows: earlier, closedAt } = await loadDay(daysAgo);
    const close = earlier.filter(isBcuDollar);
    if (close.length) return [...rows, ...close.map((row) => ({ ...row, observedAt: closedAt }))];
  }
  return rows;
}

/** Currencies the regional board carries a Uruguayan price for. */
const CURRENCIES: Record<string, string> = {
  USD: "Dólar en casas uruguayas (mejor precio)",
  EUR: "Euro en casas uruguayas (mejor precio)",
  BRL: "Real en casas uruguayas (mejor precio)",
  ARS: "Peso argentino en casas uruguayas (mejor precio)",
  PYG: "Guaraní en casas uruguayas (mejor precio)",
  CLP: "Peso chileno en casas uruguayas (mejor precio)",
};

/**
 * A quote further than this FACTOR from the market median is not a price for
 * this currency — it is a sign nobody updated.
 *
 * Deliberately a factor and not a percentage. The failure it exists to catch is
 * an order-of-magnitude one: casas that stopped trading Argentine pesos leave
 * boards up quoting eleven times the market. Anything tighter starts deciding
 * which honest casa is "too competitive", and measured against the live board
 * every tighter rule tried did exactly that: the median bid for the peso is a
 * round 0,02 shared by most of the market, so a deviation-based threshold
 * collapses onto it and throws away the casas actually bidding 0,0247.
 */
const MEDIAN_FACTOR = 2;

export function median(values: number[]): number | null {
  const sorted = values.filter((value) => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (!sorted.length) return null;
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

const withinTolerance = (value: number, reference: number): boolean =>
  value >= reference / MEDIAN_FACTOR && value <= reference * MEDIAN_FACTOR;

/** Pure builder, so tests never need Mongo. `rows` is one Montevideo day's board. */
export function buildUyQuotes(rows: LocalRateRow[], now = new Date()): RegionalQuote[] {
  const quotes: RegionalQuote[] = [];
  const at = now.toISOString();

  for (const [code, label] of Object.entries(CURRENCIES)) {
    const board = rows.filter(
      (row) => String(row.code || "").toUpperCase() === code && isPublicRate(row) && row.buy > 0 && row.sell > 0
    );
    if (!board.length) continue;

    // Each side is judged against ITS OWN median, never against the other's.
    // The minor-currency spreads here are enormous — the market median for the
    // Argentine peso is 0,02 bid against 0,05 ask, a 150% spread — so measuring
    // a bid against the ask median throws out every honest casa on the board.
    // (Measured live: doing it wrong left the peso row with no bids at all.)
    const sellReference = median(board.map((row) => row.sell));
    const buyReference = median(board.map((row) => row.buy));
    if (sellReference === null || buyReference === null) continue;
    const plausible = board.filter(
      (row) => withinTolerance(row.sell, sellReference) && withinTolerance(row.buy, buyReference)
    );
    if (!plausible.length) continue;

    // Who may headline is decided by the site's own rule, the one every page uses to crown "the best
    // price": a board past its side's band, or one frozen for days that beats every live board, stays
    // in the sample but does not set the price. Without it a dollar board unmoved since July (39,55)
    // sat below the best live bid (41,40), the validator read the pair as a broken row and dropped it,
    // and the Brazil page lost the Uruguayan price it compares against (2026-12-22).
    const offBuy = offMarketSide(plausible, code, "buy");
    const offSell = offMarketSide(plausible, code, "sell");
    const bids = plausible.filter((row) => !offBuy(row));
    const asks = plausible.filter((row) => !offSell(row));
    if (!bids.length || !asks.length) continue;

    const quote = makeQuote({
      country: "UY",
      market: "casas",
      label,
      kind: "retail",
      base: code,
      quote: "UYU",
      buy: Math.max(...bids.map((row) => row.buy)),
      sell: Math.min(...asks.map((row) => row.sell)),
      sample: plausible.length,
      updatedAt: at,
      source: meta.id,
      sourceUrl: `https://cambio-uruguay.com/cotizacion/${code.toLowerCase()}`,
    });
    if (quote) quotes.push(quote);
  }

  // The BCU reference, kept apart from the casa prices on purpose. It publishes
  // the dollar under three type names (BILLETE, CABLE, PROMED.FONDO) carrying the
  // SAME value with no spread — `BILLETE` is the cash one, so that is the one
  // named, and the others are the same number under another label.
  const bcuRows = rows.filter(isBcuDollar);
  const bcuUsd = bcuRows.find((row) => row.type === "BILLETE") ?? bcuRows[0];
  if (bcuUsd) {
    const quote = makeQuote({
      country: "UY",
      market: "bcu",
      label: "Dólar interbancario BCU (referencia oficial)",
      kind: "official",
      base: "USD",
      quote: "UYU",
      buy: bcuUsd.buy,
      sell: bcuUsd.sell,
      updatedAt: bcuUsd.observedAt ?? at,
      source: meta.id,
      sourceUrl: "https://cambio-uruguay.com/estado",
    });
    if (quote) quotes.push(quote);
  }

  return quotes;
}
