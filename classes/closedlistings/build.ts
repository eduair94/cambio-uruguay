// PURE. From each directory's stored row to the public closed listing. Built field by field: the rows
// these come from are private and carry sellers, plates and coordinates.
import { isPlaceholderPrice } from "../pricehistory/placeholder";
import { publicSaleListing } from "../propertysales/project";
import type { PublicSaleListing } from "../propertysales/types";
import { publicTitle } from "../publicText";
import { takenStatus } from "../rentals/sources/social/caption";
import { CERTAIN_STATES, CLOSED_RUBROS, type ClosedFacts, type ClosedListing, type ClosedRubro, type ClosedState } from "./types";

/** How long a closed advert is shown. */
export const CLOSED_WINDOW_DAYS = 60;
const DAY = 86_400_000;

type Row = Record<string, any>;

const day = (value: unknown): string => {
  const text = value instanceof Date ? value.toISOString() : typeof value === "string" ? value : "";
  return /^\d{4}-\d{2}-\d{2}/.test(text) ? text.slice(0, 10) : "";
};
const positive = (value: unknown): number | undefined => (typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined);
const plain = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/\s+/g, " ").trim();
const https = (value: unknown): string | null => (typeof value === "string" && /^https:\/\/[^\s"'<>]+$/.test(value) ? value : null);
/** «Santa Lucía, Canelones, Uruguay» without the country. */
const placeOf = (...parts: unknown[]): string =>
  [...new Set(parts.map(part => String(part ?? "").replace(/,?\s*Uruguay$/i, "").trim()).filter(Boolean))].join(", ").slice(0, 80);

/** Facebook's picture addresses expire in about four days: only the copies in our own bucket last. */
const lastingImage = (value: unknown): string | null => {
  const url = https(value);
  return url && !/\.fbcdn\.net\//.test(url) && !/tiktokcdn|cdninstagram/.test(url) ? url : null;
};

/**
 * Facebook labels every price UYU by default, so «950» on a gaming PC is dollars, and the directory that
 * knew it (its currency reading) no longer holds the row. Below what the cheapest thing of the kind
 * costs in pesos the price is not published rather than published wrong.
 */
const PESO_FLOOR: Partial<Record<ClosedRubro, number>> = { computadoras: 3_000, autos: 60_000, motos: 8_000, alquileres: 3_000 };

export interface ClosedInput {
  id: string;
  part: ClosedListing["part"];
  rubro: ClosedRubro;
  state: ClosedState;
  since: unknown;
  title: unknown;
  price?: unknown;
  currency?: unknown;
  image?: unknown;
  url?: unknown;
  place?: unknown[];
  source: string;
  facts?: ClosedFacts;
  firstSeen?: unknown;
  lastSeen?: unknown;
}

export function closedListing(input: ClosedInput): ClosedListing | null {
  const title = publicTitle(String(input.title ?? "")).replace(/\[hidden information\]\s*\)?/gi, " ").replace(/\s+/g, " ").trim().slice(0, 140);
  const since = input.since instanceof Date ? input.since.toISOString() : String(input.since ?? "");
  if (!title || !day(since)) return null;
  const currency = input.currency === "USD" || input.currency === "UYU" ? input.currency : null;
  const amount = positive(input.price);
  const priced = amount !== undefined && currency !== null && !isPlaceholderPrice(amount) && !(currency === "UYU" && amount < (PESO_FLOOR[input.rubro] ?? 50)) && !(currency === "USD" && amount < 5);
  const place = placeOf(...(input.place ?? []));
  const facts = Object.fromEntries(Object.entries(input.facts ?? {}).filter(([, value]) => (typeof value === "number" ? positive(value) !== undefined : !!value))) as ClosedFacts;
  return {
    id: input.id,
    part: input.part,
    rubro: input.rubro,
    state: input.state,
    certain: input.state === "sold" ? 2 : CERTAIN_STATES.includes(input.state) ? 1 : 0,
    since,
    title,
    price: priced ? Math.round(amount!) : null,
    currency: priced ? currency : null,
    // Whoever deleted an advert took its photo down with it, and its link answers nothing.
    image: input.state === "removed" ? null : lastingImage(input.image),
    url: input.state === "removed" ? null : https(input.url),
    place,
    source: input.source,
    facts,
    firstSeen: day(input.firstSeen),
    lastSeen: day(input.lastSeen),
    words: plain(`${title} ${place}`),
  };
}

/** One Facebook item that is not on offer, and the photo copied before that, if any. */
export interface ClosedItem {
  id: string;
  state: Exclude<ClosedState, "unlisted">;
  since: string;
  title: string | null;
  image: string | null;
}

/** How each directory's row says what the card needs. */
export const FACEBOOK_ROWS: Record<Exclude<ClosedRubro, "viviendas">, (row: Row) => Partial<ClosedInput>> = {
  computadoras: row => ({ title: row.title, price: row.price, currency: row.currency, place: [row.location], firstSeen: row.firstSeen, lastSeen: row.lastSeen }),
  autos: vehicle,
  motos: vehicle,
  equipar: product,
  movilidad: product,
  cortadoras: product,
  repuestos: row => ({ title: row.title, price: row.price, currency: row.currency, place: [row.department], firstSeen: row.firstSeen, lastSeen: row.lastSeen }),
  alquileres: rental,
};

function vehicle(row: Row): Partial<ClosedInput> {
  const listing = row.listing ?? {};
  return {
    title: listing.title, price: listing.price, currency: listing.currency, image: listing.picture, url: listing.permalink,
    place: [listing.neighborhood, listing.department], facts: { year: listing.year, km: listing.km ?? undefined },
    firstSeen: row.firstSeen, lastSeen: row.lastSeen,
  };
}

function product(row: Row): Partial<ClosedInput> {
  return { title: row.title, price: row.price, currency: row.currency, place: [row.location], firstSeen: row.firstSeen, lastSeen: row.lastSeen };
}

function rental(row: Row): Partial<ClosedInput> {
  return {
    title: row.title, price: row.price, currency: row.currency, place: [row.neighborhood, row.department],
    facts: { bedrooms: row.bedrooms ?? undefined, area: row.area ?? undefined, propertyType: row.propertyType ?? undefined },
    firstSeen: row.firstSeen, lastSeen: row.lastSeen,
  };
}

/**
 * The closed Facebook items of every directory, once each. An item two directories publish (an electric
 * scooter is also an equipar row) goes to the first of `order`, the more specific one.
 */
export const FACEBOOK_ORDER = ["autos", "motos", "computadoras", "cortadoras", "movilidad", "repuestos", "alquileres", "equipar"] as const satisfies readonly ClosedRubro[];

export function facebookClosed(items: readonly ClosedItem[], rows: ReadonlyMap<ClosedRubro, ReadonlyMap<string, Row>>): ClosedListing[] {
  return items.flatMap(item => {
    for (const rubro of FACEBOOK_ORDER) {
      const row = rows.get(rubro)?.get(item.id);
      if (!row) continue;
      const own = FACEBOOK_ROWS[rubro](row);
      const listing = closedListing({
        ...own, id: `fb:${item.id}`, part: "facebook", rubro, state: item.state, since: item.since, title: own.title || item.title, image: item.image,
        url: `https://www.facebook.com/marketplace/item/${item.id}/`, source: "facebook",
      });
      return listing ? [listing] : [];
    }
    return [];
  });
}

/**
 * The sources whose absence was checked against the portal on 2026-12-25: Mercado Libre said
 * "finalizada" or "pausada" in 32 of 32 retired adverts, and the two dealers' sites answer that the
 * page does not exist. The other dealers keep a sold car's page up, so theirs proves nothing.
 */
const VEHICLE_SOURCES = new Set(["mercadolibre", "shoppingdeautos", "julio"]);

/** A car or motorbike its portal no longer publishes. `since` is the last day it was seen there. */
export function vehicleClosed(rubro: "autos" | "motos", row: Row): ClosedListing | null {
  const source = String(row.listing?.source ?? "");
  if (!row.key || !row.retiredAt || !VEHICLE_SOURCES.has(source)) return null;
  return closedListing({ ...vehicle(row), id: String(row.key), part: "portales", rubro, state: "unlisted", since: row.lastSeen, title: row.listing?.title, source });
}

/**
 * A kept rental departure (classes/rentals/departures.ts): its own title says it is taken, or `down`,
 * its portal answered that the advert was deleted. An assumption alone is not told.
 */
export function rentalClosed(row: Row, down = false): ClosedListing | null {
  const taken = takenStatus(String(row.title ?? ""));
  const state: ClosedState | null = taken === "alquilado" ? "sold" : taken === "reservado" ? "reserved" : down ? "unlisted" : null;
  if (!state || !row.advertId) return null;
  return closedListing({ ...rental(row), id: `alquiler:${row.advertId}`, part: "portales", rubro: "alquileres", state, since: row.lastSeen, title: row.title, source: String(row.source ?? "") });
}

/** The currency of a closed home, read as the directory read it (classes/propertysales/currency.ts). */
export type SaleCurrencyRead = (sale: PublicSaleListing) => PublicSaleListing | null;

/**
 * A home for sale that is down, as the sales directory published it the day it was last seen: the same
 * vetoes on token prices, partial prices, peso/dollar mix-ups and land. A private person's name and
 * contact went away with their advert.
 */
export function closedSale(row: Row, usdUyu?: number, readCurrency: SaleCurrencyRead = sale => sale): PublicSaleListing | null {
  const lastSeen = Date.parse(String(row.lastSeen));
  if (!row.id || !row.listing || !Number.isFinite(lastSeen)) return null;
  const published = publicSaleListing({ listing: row.listing, firstSeen: row.firstSeen }, new Date(lastSeen + DAY).toISOString(), usdUyu);
  const listing = published && readCurrency(published);
  if (!listing) return null;
  return { ...listing, sellerName: listing.sellerType === "inmobiliaria" ? listing.sellerName : "", ownerDirect: null };
}

/** `usdUyu`: without it a home priced in pesos cannot be checked and is not told. */
export function saleClosed(row: Row, usdUyu?: number, readCurrency?: SaleCurrencyRead): ClosedListing | null {
  const listing = closedSale(row, usdUyu, readCurrency);
  if (!listing) return null;
  const { built, total, reported } = listing.areas;
  return closedListing({
    id: String(row.id), part: "portales", rubro: "viviendas", state: "unlisted", since: listing.lastSeen, title: listing.title, price: listing.price.amount, currency: listing.price.currency,
    image: listing.image, url: listing.url, place: [listing.neighborhood || listing.locality, listing.department], source: listing.source,
    facts: { bedrooms: listing.bedrooms ?? undefined, area: built ?? total ?? reported ?? undefined, propertyType: listing.propertyType },
    firstSeen: row.firstSeen, lastSeen: row.lastSeen,
  });
}

/** Two adverts of the same publisher with the same words are the same home. */
export const saleTwinKey = (listing: Row): string =>
  [listing.source, plain(String(listing.sellerName ?? "")), plain(String(listing.title ?? "")), listing.bedrooms ?? "", plain(String(listing.neighborhood ?? ""))].join("|");

export const windowStart = (now: Date, days = CLOSED_WINDOW_DAYS): string => new Date(now.getTime() - days * DAY).toISOString();

export type ClosedCounts = Record<ClosedRubro, Partial<Record<ClosedState, number>>>;

export function countClosed(rows: ReadonlyArray<Pick<ClosedListing, "rubro" | "state">>): ClosedCounts {
  const counts = Object.fromEntries(CLOSED_RUBROS.map(rubro => [rubro, {}])) as ClosedCounts;
  for (const { rubro, state } of rows) counts[rubro][state] = (counts[rubro][state] ?? 0) + 1;
  return counts;
}
