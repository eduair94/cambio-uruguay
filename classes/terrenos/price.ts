import { HECTARE, landArea } from "./area";
import type { LandArea, LandKind, LandPrice, LandPriceRefusal } from "./types";
import { plain, readNumber } from "./text";

export interface PriceInput {
  kind: LandKind;
  amount: number;
  currency: "USD" | "UYU";
  usdUyu: number;
  area: LandArea | null;
  title: string;
  description: string;
}

const MONEY = "(?:usd|us\\$|u\\s?\\$\\s?s|u\\$d|dolares|dls\\.?)";
const AMOUNT = "(\\d[\\d.,]*)(\\s*(?:mil|k)\\b)?";
/** Below this no lot in the country is offered whole: it is a placeholder, a fee or a unit price. */
export const LAND_MIN_USD = 4_000;

interface Quoted {
  value: number;
  before: string;
  after: string;
}

/** Every dollar amount the advert writes, with the words around it. */
function quoted(text: string): Quoted[] {
  const found: Quoted[] = [];
  for (const pattern of [new RegExp(`${MONEY}\\s*\\.?\\s*:?\\s*${AMOUNT}`, "g"), new RegExp(`${AMOUNT}\\s*${MONEY}`, "g")]) {
    for (const match of text.matchAll(pattern)) {
      const number = readNumber(match[1]!);
      if (number === null || number <= 0) continue;
      const index = match.index ?? 0;
      found.push({
        value: match[2] ? number * 1_000 : number,
        before: text.slice(Math.max(0, index - 60), index),
        after: text.slice(index + match[0].length, index + match[0].length + 60),
      });
    }
  }
  return found;
}

const PER_HECTARE = /^\s*(?:dolares\s*)?(?:\/|x|por|la|cada|c\/|\(?por)\s*(?:cada\s*|la\s*)?(?:ha\b|has\b|hectareas?)/;
const perHectare = (quote: Quoted) => PER_HECTARE.test(quote.after) || /\b(?:por|la|cada) (?:ha|hectarea)\s*:?\s*$/.test(quote.before);
const PER_M2 = /^\s*(?:dolares\s*)?(?:\/|x|por|el|cada|c\/)\s*(?:el\s*|cada\s*)?(?:m2|metros?(?:\s*cuadrados?)?|mt2|mts2)/;
const DOWN_PAYMENT = /\b(?:entrega(?:s|ndo)?(?:\s+(?:inicial|minima|de|desde|con|por|solo|sola))*|anticipo(?:\s+de)?|sena(?:\s+de)?|cuotas?(?:\s+(?:de|desde|fijas|mensuales))*|adelanto(?:\s+de)?|pago inicial(?:\s+de)?)\s*:?\s*$/;
const PLUS_BALANCE = /^\s*(?:de\s+entrega|\+|mas)\s*(?:de\s+)?(?:(?:el\s+)?saldo|cuotas|financiacion|financiado|\d+\s*cuotas|y\s+saldo)|^\s*de\s+(?:entrega|anticipo|sena)\b|^\s*y\s+(?:el\s+)?saldo\b|^\s*(?:y|\+|mas)\s+\d+\s+cuotas/;
const TOTAL = /\b(?:precio|valor)\s+(?:total|contado|final|lista|de lista|de venta)[^.\n]{0,25}$|\btotal\s*:?\s*$/;

/** 1111, 99999999, 123456: typed to get past a required field. */
function filler(amount: number): boolean {
  const digits = String(Math.round(amount));
  return digits.length >= 3 && (/^(\d)\1+$/.test(digits) || "1234567890".startsWith(digits));
}

/**
 * What the published amount buys, when it buys the whole land; otherwise why it does not.
 *
 * The portals have one price field and the advert's own words say what was typed there: the whole
 * land, one hectare ("US$ 2.700" for 298 hectares), one m², or the down payment of a financed lot.
 */
export function landPrice(input: PriceInput): LandPrice | LandPriceRefusal {
  const { amount, currency, usdUyu, area } = input;
  if (!Number.isFinite(amount) || amount <= 0 || filler(amount)) return "placeholder";
  const usd = currency === "USD" ? amount : amount / usdUyu;
  if (!Number.isFinite(usd)) return "placeholder";
  const text = plain(`${input.title}\n${input.description}`);
  if (/\bprecio (?:a )?consultar\b|\bconsult(?:ar|e) (?:por )?(?:el )?precio\b/.test(text) && usd < 20_000) return "placeholder";
  const quotes = quoted(text);
  const same = quotes.filter(quote => Math.abs(quote.value - amount) <= amount * 0.01);
  if (currency === "USD" && same.length) {
    if (same.some(perHectare) && same.every(quote => !TOTAL.test(quote.before))) return "per_unit";
    if (same.some(quote => PER_M2.test(quote.after))) return "per_unit";
    if (same.some(quote => (DOWN_PAYMENT.test(quote.before) || PLUS_BALANCE.test(quote.after)) && !TOTAL.test(quote.before)) &&
      !same.some(quote => TOTAL.test(quote.before))) return "down_payment";
  }
  // The advert names a clearly higher total: the field holds a part of it.
  if (currency === "USD" && quotes.some(quote => TOTAL.test(quote.before) && quote.value > amount * 1.15 && quote.value < amount * 20)) return "down_payment";
  if (usd < LAND_MIN_USD) return usd < 1_000 || !area ? "placeholder" : "per_unit";
  if (usd > 200_000_000) return "placeholder";
  const from = same.some(quote => /\b(?:desde|a partir de)\s*(?:los\s*)?$/.test(quote.before)) ||
    /\bdesde\s*(?:usd|us\$|u\s?\$\s?s)/.test(plain(input.title));
  return { usd: Math.round(usd), amount, currency, basis: "total", from };
}

/** No rural land in the country is offered below this, so a lower quotient is a price per hectare. */
const CHEAPEST_HECTARE_USD = 900;

/**
 * One hectare's price turned into the whole land's. Only for rural land whose surface the advert's
 * own text gives, and when the advert says "por hectárea" or the amount could not buy the whole.
 */
function wholeFromHectare(input: ReadInput, area: LandArea | null): LandPrice | null {
  const { amount, currency } = input;
  if (input.kind === "terreno" || currency !== "USD" || !area || (area.check !== "confirmed" && area.check !== "text")) return null;
  if (amount < 1_500 || amount > 60_000 || filler(amount)) return null;
  const hectares = area.m2 / HECTARE;
  const quotes = quoted(plain(`${input.title}\n${input.description}`)).filter(quote => Math.abs(quote.value - amount) <= amount * 0.01);
  if (quotes.some(quote => TOTAL.test(quote.before))) return null;
  const said = quotes.some(perHectare);
  // Unsaid, the amount has to be a price some hectare really has: a big field never asks US$ 30.000.
  const plausible = amount <= (hectares < 50 ? 25_000 : 15_000);
  if (!(said ? hectares >= 5 : hectares >= 10 && plausible && amount / hectares < CHEAPEST_HECTARE_USD)) return null;
  return { usd: Math.round(amount * hectares), amount, currency, basis: "per_hectare", from: false };
}

export interface ReadInput {
  kind: LandKind;
  amount: number;
  currency: "USD" | "UYU";
  usdUyu: number;
  declared: number | null;
  title: string;
  description: string;
}

/**
 * Surface and price together, because each one settles the other's unit: the price rules out an
 * impossible surface, and a surface confirmed by the text gives away a price that is per hectare.
 */
export function readLand(input: ReadInput): { area: LandArea | null; price: LandPrice | LandPriceRefusal } {
  const { kind, title, description, declared } = input;
  const free = kind === "terreno" ? null : landArea({ kind, declared, title, description, priceUsd: null });
  const whole = wholeFromHectare(input, free);
  if (whole) return { area: free, price: whole };
  const usd = input.currency === "USD" ? input.amount : input.amount / input.usdUyu;
  const area = landArea({ kind, declared, title, description, priceUsd: usd >= 1_000 ? usd : null });
  const price = landPrice({ ...input, area });
  if (kind !== "terreno" && typeof price !== "string") {
    // The text gives a surface this amount could not buy, or gives none and the amount is one hectare's.
    if (free && free.check !== "declared" && free.m2 >= 5 * HECTARE && price.usd / free.m2 * HECTARE < CHEAPEST_HECTARE_USD) return { area: free, price: "per_unit" };
    if (!area && price.usd < 15_000) return { area, price: "per_unit" };
  }
  return { area, price };
}
