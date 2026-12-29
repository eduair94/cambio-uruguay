// Pure tool handlers over the `CambioApi` seam. No network, no MCP types here —
// just data in, structured data out — so each is unit-tested with a fake API.
//
// Rate convention (from the user's perspective):
//   - "buy a currency"  → a house SELLS it to you at its `sell` price; cheaper is
//     better, so the best buy price is the LOWEST `sell`.
//   - "sell a currency" → a house BUYS it from you at its `buy` price; higher is
//     better, so the best sell price is the HIGHEST `buy`.
// Best market rates (most favorable to the user) drive conversions.

import type { CambioApi, HouseInfo, NewsItem, RateRow } from "./api.js";
import { offMarketSide } from "./marketOutlier.js";

/** Quote types that are not retail cash exchange and are excluded from market math. */
const INTERBANK_TYPES = new Set(["INTERBANCARIO", "FONDO/CABLE", "CABLE", "BILLETE", "PROMED.FONDO"]);

/** A retail quote is a real casa de cambio cash price (not BCU, not interbank). */
function isRetail(r: RateRow): boolean {
  return r.origin !== "bcu" && !INTERBANK_TYPES.has(r.type) && r.buy > 0 && r.sell > 0;
}

function houseName(local: Record<string, HouseInfo>, origin: string): string {
  return local[origin]?.name ?? origin;
}

/**
 * What a price needs besides walking in: a bank publishes its counter and its app under one name
 * (BROU 42,65 and eBROU 42,15), and without this they read as two prices of the same thing.
 */
function channelOf({ origin, type }: RateRow): string | undefined {
  // The two that price only for their own cardholders (app/utils/exchangeChannel.ts says the same).
  if (origin === "prex" || origin === "oca") return "sólo con su tarjeta o cuenta, sin mostrador";
  if (!type) return undefined;
  if (type === "EBROU") return "eBROU, sólo por la app y con cuenta";
  if (type === "TRANSFERENCIA") return "por transferencia, sólo con cuenta en el banco";
  return type.toLowerCase();
}

const needsAccount = ({ origin, type }: RateRow) => origin === "prex" || origin === "oca" || type === "EBROU" || type === "TRANSFERENCIA";

export interface BestPrice {
  origin: string;
  name: string;
  channel?: string;
  /** Where it has branches: the best price may be in another city. */
  departments?: string[];
  rate: number;
  /** Others at that same price: one of them may be closer. */
  tied: string[];
  /** The best one anybody can walk into, when the best of all asks for an account. */
  counter?: Omit<BestPrice, "counter">;
}

/** The row with the best price of a side, never one the market rejects on it. */
function bestRow(rows: RateRow[], off: OffMarket, side: "buy" | "sell"): RateRow | undefined {
  const fair = rows.filter((r) => !off[side](r));
  return fair.length ? fair.reduce((a, b) => ((side === "sell" ? b.sell < a.sell : b.buy > a.buy) ? b : a)) : undefined;
}

function bestPrice(rows: RateRow[], local: Record<string, HouseInfo>, off: OffMarket, side: "buy" | "sell"): BestPrice {
  const describe = (best: RateRow): BestPrice => ({
    origin: best.origin,
    name: houseName(local, best.origin),
    channel: channelOf(best),
    departments: local[best.origin]?.departments,
    rate: best[side],
    tied: rows.filter((r) => r !== best && r[side] === best[side] && !off[side](r) && (needsAccount(best) || !needsAccount(r))).map((r) => houseName(local, r.origin)),
  });
  const best = bestRow(rows, off, side)!;
  const counter = needsAccount(best) ? bestRow(rows.filter((r) => !needsAccount(r)), off, side) : undefined;
  return { ...describe(best), ...(counter && { counter: describe(counter) }) };
}

/** Which side of a row is too good to be a market price: a sell that cheap, a buy that generous. */
interface OffMarket {
  buy: (r: RateRow) => boolean;
  sell: (r: RateRow) => boolean;
}

async function retailRows(
  api: CambioApi,
  currency: string
): Promise<{ rows: RateRow[]; local: Record<string, HouseInfo>; off: OffMarket }> {
  const code = currency.toUpperCase();
  const [all, local] = await Promise.all([api.getRates(), api.getLocalData()]);
  const rows = all.filter((r) => r.code === code && isRetail(r));
  if (rows.length === 0) {
    throw new Error(`No retail rates found for currency "${code}".`);
  }
  // The rule the site crowns its best price with (src/marketOutlier.ts), judged against one board
  // per house: until 2026-11-11 the best dollar sell here was a board frozen since July at 39,55,
  // and the bots posted it.
  const board = [...new Map(rows.map((r) => [r.origin, r] as const).reverse()).values()];
  const off = { buy: offMarketSide(board, code, "buy"), sell: offMarketSide(board, code, "sell") };
  return { rows, local, off };
}

export interface HousePrice {
  origin: string;
  name: string;
  /** Set when the price is not the one of the counter (see channelOf). */
  channel?: string;
  buy: number;
  sell: number;
  spread: number;
  /**
   * True when a side of this board is too good to be a market price (a stale or misparsed
   * pizarra), or the board is frozen and would otherwise be named best: it is listed, and never
   * named best, nor counted in the averages or the spread.
   */
  offMarket: boolean;
  /** The API's mark: this board has not changed its prices for days. */
  frozen: boolean;
}

export interface RatesResult {
  currency: string;
  date: string;
  houseCount: number;
  marketAvgBuy: number;
  marketAvgSell: number;
  bestBuy: BestPrice;
  bestSell: BestPrice;
  lowestSpread: { origin: string; name: string; channel?: string; spread: number };
  houses: HousePrice[];
}

export async function getRates(api: CambioApi, args: { currency: string }): Promise<RatesResult> {
  const code = args.currency.toUpperCase();
  const { rows, local, off } = await retailRows(api, code);

  const houses: HousePrice[] = rows
    .map((r) => ({
      origin: r.origin,
      name: houseName(local, r.origin),
      channel: channelOf(r),
      buy: r.buy,
      sell: r.sell,
      spread: r.sell - r.buy,
      offMarket: off.buy(r) || off.sell(r),
      frozen: r.frozen === true,
    }))
    .sort((a, b) => a.sell - b.sell);

  const avg = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / xs.length;
  const buyable = rows.filter((r) => !off.buy(r));
  const sellable = rows.filter((r) => !off.sell(r));
  const clean = houses.filter((h) => !h.offMarket);
  const lowestSpreadHouse = (clean.length ? clean : houses).reduce((a, b) => (b.spread < a.spread ? b : a));
  const date = rows.reduce((d, r) => (r.date > d ? r.date : d), rows[0].date);

  return {
    currency: code,
    date,
    houseCount: rows.length,
    marketAvgBuy: avg(buyable.map((r) => r.buy)),
    marketAvgSell: avg(sellable.map((r) => r.sell)),
    bestBuy: bestPrice(rows, local, off, "buy"),
    bestSell: bestPrice(rows, local, off, "sell"),
    lowestSpread: { origin: lowestSpreadHouse.origin, name: lowestSpreadHouse.name, channel: lowestSpreadHouse.channel, spread: lowestSpreadHouse.spread },
    houses,
  };
}

export interface BestHouseResult extends BestPrice {
  currency: string;
  side: "buy" | "sell";
  spread: number;
}

export async function bestHouse(api: CambioApi, args: { currency: string; side: "buy" | "sell" }): Promise<BestHouseResult> {
  if (args.side !== "buy" && args.side !== "sell") {
    throw new Error(`Invalid side "${args.side}"; expected "buy" or "sell".`);
  }
  const code = args.currency.toUpperCase();
  const { rows, local, off } = await retailRows(api, code);
  // buy → user buys the currency → lowest sell. sell → user sells → highest buy. Never a price the
  // market rejects on that side.
  const priced = args.side === "buy" ? "sell" : "buy";
  const pick = bestRow(rows, off, priced)!;
  return { currency: code, side: args.side, ...bestPrice(rows, local, off, priced), spread: pick.sell - pick.buy };
}

export interface ConvertResult {
  amount: number;
  from: string;
  to: string;
  result: number;
  /** Effective from→to multiplier (`result / amount`). */
  rate: number;
  path: string;
  /** The price used at each step, and whose it is. */
  steps: BestHouseResult[];
  /** The same amount at prices anybody can walk into, when a step asks for an account. */
  counterResult?: number;
}

export async function convert(api: CambioApi, args: { amount: number; from: string; to: string }): Promise<ConvertResult> {
  const from = args.from.toUpperCase();
  const to = args.to.toUpperCase();
  const amount = args.amount;

  // Always through the peso: what is not one is sold for pesos first, and bought with them after.
  const steps: BestHouseResult[] = [];
  if (from !== to && from !== "UYU") steps.push(await bestHouse(api, { currency: from, side: "sell" }));
  if (from !== to && to !== "UYU") steps.push(await bestHouse(api, { currency: to, side: "buy" }));
  const through = (rateOf: (step: BestHouseResult) => number) =>
    steps.reduce((value, step) => (step.side === "sell" ? value * rateOf(step) : value / rateOf(step)), amount);
  const result = through((step) => step.rate);

  return {
    amount,
    from,
    to,
    result,
    rate: amount === 0 ? 0 : result / amount,
    path: [...new Set([from, "UYU", to])].filter((code) => from !== to || code === from).join("->"),
    steps,
    ...(steps.some((step) => step.counter) && { counterResult: through((step) => step.counter?.rate ?? step.rate) }),
  };
}

export interface HouseListItem {
  origin: string;
  name: string;
  website?: string;
  departments?: string[];
}

export async function listHouses(api: CambioApi): Promise<HouseListItem[]> {
  const local = await api.getLocalData();
  return Object.entries(local)
    .map(([origin, info]) => ({
      origin,
      name: info.name ?? origin,
      website: info.website,
      departments: info.departments,
    }))
    .sort((a, b) => a.name.localeCompare(b.name));
}

export async function getEvolution(
  api: CambioApi,
  args: { origin: string; currency: string; period?: number }
): Promise<unknown> {
  return api.getEvolution(args.origin, args.currency.toUpperCase(), args.period);
}

export async function getNews(api: CambioApi, args: { limit?: number } = {}): Promise<NewsItem[]> {
  return api.getNews(args.limit);
}

/** Strip `<think>` reasoning blocks and known provider prefixes from an AI insight. */
export function cleanInsight(raw: string): string {
  return raw
    .replace(/<think>[\s\S]*?<\/think>/gi, "")
    .trim()
    .replace(/^(?:WormGPT|Assistant|AI)\s*:\s*/i, "")
    .trim();
}

export interface DailySummaryResult {
  type: string;
  lang: string;
  currency?: string;
  summary: string;
  cached: boolean;
  truncated: boolean;
}

export async function dailySummary(
  api: CambioApi,
  args: { lang?: string; currency?: string }
): Promise<DailySummaryResult> {
  const lang = args.lang ?? "es";
  const currency = args.currency ? args.currency.toUpperCase() : undefined;
  const type = currency ? "currency_analysis" : "market_summary";
  const r = await api.getInsight({ type, lang, currency });
  return {
    type,
    lang,
    currency,
    summary: cleanInsight(r.insight),
    cached: r.cached,
    truncated: r.truncated,
  };
}
