// Facebook Marketplace for the retail directories (chairs, equipar, movilidad), read from the
// logged-in profile Chrome over CDP with the shared search reader (classes/facebook/search.ts):
// each search scrolled to the end or to its cap, the cards taken from Facebook's GraphQL stream.
//
// Until 2026-10-09 this went through the scraper service on the 104 box (pm2 `facebook_marketplace`,
// :9657, trustpilot repo), which scrolls a few screens and then parses the visible grid. The grid
// is virtualized — the DOM never holds more than ~45 item links — so the cards that scrolled past
// were lost before it read, and it capped each search at 40. That service stays as the fallback
// when the browser cannot be reached (`RETAIL_FB_BROWSER=0` forces it).
//
// Marketplace is the used half of the Uruguayan market — an Aeron at a third of retail, a fridge at
// a quarter — so its listings are marked `used` unless the seller says otherwise and are never
// mixed into the "new" price statistics. A search card carries no condition at all (only the
// bridge's text grid sometimes did), so through the browser every card is `used`.
//
// A Marketplace title identifies almost nothing ("heladera funcionando", "juego de ollas"), so a
// caller must never use these rows to build a branded product row. They belong in a used-price band
// for a category, and nowhere else. The seller's name is never copied: on Marketplace it is usually
// a private person's.
import { UY_INTERIOR_ANCHOR_RADIUS_KM } from "../../facebook/anchors";
import { readMarketplaceSearches, type MarketplaceSearchRead } from "../../facebook/search";
import { fetchJson } from "../net";
import type { CategorySpec, RetailListing, RetailSourceResult } from "../types";

const API_BASE = (
  process.env.RETAIL_FB_API ||
  process.env.CHAIR_FB_API ||
  "http://104.234.204.107:9657/facebook/marketplace"
).replace(/\/+$/, "");
const PER_QUERY = Number(process.env.RETAIL_FB_LIMIT || process.env.CHAIR_FB_LIMIT || 40);
const SELLER = "Facebook Marketplace";

/**
 * Per run. A price band needs a few hundred cards per category, not the whole market, and every
 * scroll spends the same session rentals and autos read with: 8 pages (~190 cards) a search once a
 * day, 3 pages every hour. The lock wait covers another job's read (rentals, autos).
 */
export const RETAIL_FB_BUDGET = {
  // 40 minutes since 2026-10-11: equipar's daily run now reads its whole plan (~55 searches at
  // ~35 s each) instead of the first 26. Since 2026-10-14 equipar, movilidad and chairs pass their
  // own deeper daily budget (`depth`), so this is what a caller gets without one.
  daily: { maxScrolls: 8, minutes: 40, lockWaitMinutes: 20 },
  fast: { maxScrolls: 3, minutes: 8, lockWaitMinutes: 10 },
  stagnantRounds: 3,
  /** A deep read (`depth`) waits longer before calling a list ended: a slow page is not the end. */
  deepStagnantRounds: 5,
  gapMs: 6_000,
} as const;

/**
 * A daily run that reads deeper than {@link RETAIL_FB_BUDGET}.daily. Since equipar and movilidad
 * publish every accepted advert in their directories (4 days), depth is coverage there, not only a
 * price band: measured 2026-10-14, the same searches scrolled 30 times instead of 8 kept 30–95 % of
 * their cards accepted down to the last page, and none of them had ended.
 */
export interface RetailFacebookDepth {
  maxScrolls: number;
  minutes: number;
}

/** One Marketplace list of a category's plan. */
export interface RetailFacebookSearch {
  query: string;
  /** Anchor slug; absent = the run's home ({@link location}). */
  location?: string;
  /** Marketplace filters: a price band, or an anchor's radius. */
  params?: Readonly<Record<string, number>>;
  /** May end on its first page (a small town within its radius): see classes/facebook/search.ts. */
  narrow?: boolean;
}

/**
 * A category's Marketplace lists: its wordings, then its first wording in each price band, then its
 * first wording from each interior anchor within the measured radius.
 */
export function fbSearchesFor(spec: CategorySpec): RetailFacebookSearch[] {
  const queries = spec.fbQueries ?? [];
  const first = queries[0];
  if (!first) return [];
  return [
    ...queries.map((query) => ({ query })),
    ...(spec.fbPriceBands ?? []).map(([minPrice, maxPrice]) => ({ query: first, params: { minPrice, maxPrice } })),
    ...(spec.fbAnchors ?? []).map((anchor) => ({
      query: first, location: anchor, params: { radius: UY_INTERIOR_ANCHOR_RADIUS_KM }, narrow: true,
    })),
  ];
}

interface FbListing {
  id?: string;
  title?: string;
  url?: string;
  price?: { amount?: number; currency?: string };
  image?: string | null;
  location?: string | null;
  condition?: string | null;
  seller?: string | null;
}

interface FbResponse {
  ok?: boolean;
  error?: string;
  results?: FbListing[];
}

const location = (): string => process.env.RETAIL_FB_LOCATION || process.env.CHAIR_FB_LOCATION || "montevideo";

/** One card under one category, or null when the category or the price does not take it. */
function toListing(item: FbListing, spec: CategorySpec, observedAt: string): RetailListing | null {
  const id = String(item.id || "").trim();
  const title = String(item.title || "").trim();
  const amount = Number(item.price?.amount);
  const currency = String(item.price?.currency || "UYU").toUpperCase();
  if (!id || !title || !Number.isFinite(amount) || amount <= 0) return null;
  if (currency !== "UYU" && currency !== "USD") return null;
  if (!spec.accept(title)) return null;
  const condition = String(item.condition || "").toLowerCase();
  return {
    listingId: `fb:${id}`,
    source: "facebook",
    sellerKey: "facebook",
    sellerName: SELLER,
    channel: "classifieds",
    title,
    url: String(item.url || `https://www.facebook.com/marketplace/item/${id}`),
    price: amount,
    currency,
    condition: condition.includes("nuevo") || condition.includes("new") ? "new" : "used",
    available: true,
    image: item.image || null,
    brand: "",
    model: "",
    catalogId: null,
    attributes: { CATEGORY_SPEC: spec.key },
    rating: null,
    ratingCount: 0,
    location: item.location || null,
    freeShipping: null,
    officialStore: false,
    observedAt,
  };
}

export interface RetailFacebookOptions {
  /** The hourly pass: fewer pages per search. */
  fast?: boolean;
  /**
   * Which slice of the plan this run reads when the budget is shorter than the plan: it starts at
   * `rotation × budget`, wrapped. Equipar's hourly run passes the UTC hour. Without it every run read
   * the SAME first searches: on 2026-10-11 the plan had 47 searches, the daily budget 26 and the
   * hourly 13, and twelve categories (acolchado onwards) had not had one Marketplace search in days.
   */
  rotation?: number;
  /** A deeper daily read (never the hourly pass): see {@link RetailFacebookDepth}. */
  depth?: RetailFacebookDepth;
  /** The browser reader; defaults to the profile Chrome. */
  reader?: typeof readMarketplaceSearches;
}

export async function harvestFacebookMarketplace(
  specs: readonly CategorySpec[],
  maxQueries = Number(process.env.RETAIL_FB_MAX_QUERIES || 0) || Infinity,
  options: RetailFacebookOptions = {}
): Promise<RetailSourceResult> {
  if (process.env.RETAIL_FB_ENABLED === "0" || process.env.CHAIR_FB_ENABLED === "0") {
    return { listings: [], ok: true, note: "deshabilitado por configuración" };
  }
  const observedAt = new Date().toISOString();

  // Interleaved like the MercadoLibre plan: a budget cut has to cost every category its tail, not
  // one category everything. Callers put what matters first; Marketplace only feeds the used side,
  // so the categories that publish a used band come before the ones that advise against used.
  const ordered = [...specs.filter((spec) => spec.usedOk !== false), ...specs.filter((spec) => spec.usedOk === false)];
  type Planned = ReturnType<typeof fbSearchesFor>[number] & { spec: CategorySpec };
  const lists = new Map(ordered.map((spec) => [spec, fbSearchesFor(spec)]));
  const planned: Planned[] = [];
  for (let round = 0; ; round++) {
    const slice = ordered
      .map((spec) => {
        const search = lists.get(spec)?.[round];
        return search ? { ...search, spec } : null;
      })
      .filter((entry): entry is Planned => entry !== null);
    if (!slice.length) break;
    planned.push(...slice);
  }
  const budget = Math.min(planned.length, Math.max(0, maxQueries));
  const start = budget && budget < planned.length ? ((Math.max(0, Math.floor(options.rotation ?? 0)) * budget) % planned.length) : 0;
  const budgeted = [...planned.slice(start), ...planned.slice(0, start)].slice(0, budget);
  const outOfBudget = planned.length > budgeted.length ? `, ${planned.length - budgeted.length} búsquedas fuera de presupuesto` : "";

  let fallbackReason = "";
  if (process.env.RETAIL_FB_BROWSER !== "0" && budgeted.length) {
    const deep = options.fast ? undefined : options.depth;
    const budget = options.fast ? RETAIL_FB_BUDGET.fast : { ...RETAIL_FB_BUDGET.daily, ...deep };
    const read: MarketplaceSearchRead = await (options.reader ?? readMarketplaceSearches)({
      owner: "retail",
      searches: budgeted.map(({ query, location: anchor, params, narrow }) => ({
        location: anchor ?? location(), query, ...(params ? { params } : {}), ...(narrow ? { narrow } : {}),
      })),
      maxScrolls: budget.maxScrolls,
      stagnantRounds: deep ? RETAIL_FB_BUDGET.deepStagnantRounds : RETAIL_FB_BUDGET.stagnantRounds,
      maxDurationMs: budget.minutes * 60_000,
      gapMs: RETAIL_FB_BUDGET.gapMs,
      lockWaitMs: budget.lockWaitMinutes * 60_000,
      // A narrow wording ("juego de ollas") can end on its first page; that is not the throttle.
      stallFloor: 20,
      // Every search's first page is worth more than stopping early: see stopOnStalls.
      stopOnStalls: false,
    });
    if (read.busy || (read.sessionLost && !read.lists)) {
      // Not the bridge: it drives the same Chrome, which another job is scrolling right now or
      // whose session is gone.
      return { listings: [], ok: false, note: `no disponible: ${read.note}` };
    }
    if (read.lists > 0) {
      const cards = new Map(read.cards.map((card) => [card.id, card]));
      const byId = new Map<string, RetailListing>();
      budgeted.forEach(({ spec }, index) => {
        for (const id of read.perSearch[index] ?? []) {
          const card = cards.get(id);
          const listing = card && toListing(card, spec, observedAt);
          if (listing) byId.set(listing.listingId, listing);
        }
      });
      return {
        listings: [...byId.values()],
        ok: true,
        note: `${byId.size} publicaciones${outOfBudget}; navegador: ${read.cards.length} tarjetas, `
          + `${read.lists} búsquedas (${read.exhausted} leídas hasta el final, ${read.stalled} frenadas), ${read.failed} fallidas`
          + (read.note ? `; ${read.note}` : ""),
      };
    }
    fallbackReason = `navegador sin lecturas (${read.note || "sin búsquedas"}); `;
  }

  const byId = new Map<string, RetailListing>();
  let reachable = false;
  let lastError = "";
  for (const { query, spec, params, location: anchor } of budgeted) {
    // The bridge takes no filter: a price band or an anchor's radius would only repeat its
    // wording's search.
    if (params || anchor) continue;
    const url = `${API_BASE}/search?${new URLSearchParams({ q: query, location: location(), limit: String(PER_QUERY) })}`;
    const payload = await fetchJson<FbResponse>(url, { timeoutMs: 120_000, retries: 1, unthrottled: true });
    if (!payload) {
      lastError = "sin respuesta del servicio";
      continue;
    }
    if (payload.error) lastError = payload.error;
    if (!Array.isArray(payload.results)) continue;
    reachable = true;
    for (const item of payload.results) {
      const listing = toListing(item, spec, observedAt);
      if (listing) byId.set(listing.listingId, listing);
    }
  }

  return {
    listings: [...byId.values()],
    ok: reachable,
    note: reachable
      ? `${fallbackReason}${byId.size} publicaciones${outOfBudget}`
      : `${fallbackReason}no disponible${lastError ? `: ${lastError}` : ""}`,
  };
}
