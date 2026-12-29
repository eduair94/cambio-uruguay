// MercadoLibre Uruguay, read through the existing scraper service on the 104 box
// (pm2 app `mercadolibre`, `servers/mercadolibre-server.ts` in the trustpilot repo). We do NOT
// re-implement the MLU client here: that service already owns the device ids, headers and proxy
// handling, and it is the same bridge other projects use.
import { fetchJson } from "../net";
import { listPriceOf } from "../price";
import type { CategorySpec, RetailListing, RetailSourceResult } from "../types";

const API_BASE = (
  process.env.RETAIL_ML_API ||
  process.env.CHAIR_ML_API ||
  "http://104.234.204.107:9656/mercadolibre"
).replace(/\/+$/, "");
/** El puente propio de ML; también lo usa la ficha de monopatines (`classes/movilidad/specs/read.ts`). */
export const ML_API_BASE = API_BASE;
const PAGE_SIZE = 50;
const MAX_PAGES_PER_QUERY = Number(process.env.RETAIL_ML_MAX_PAGES || process.env.CHAIR_ML_MAX_PAGES || 4);

interface MlSearchResponse {
  paging?: { total?: number; offset?: number; limit?: number; returned?: number };
  results?: MlResult[];
}

interface MlResult {
  id?: string;
  catalog_product_id?: string | null;
  title?: string;
  permalink?: string;
  category_id?: string;
  condition?: string;
  price?: {
    amount?: number;
    currency?: string;
    /** MercadoLibre's own crossed-out reference price ("antes"), when the listing carries one. */
    original_amount?: number;
  };
  image?: string;
  seller?: { id?: number; name?: string; official_store?: boolean; city?: string };
  reviews?: { rating?: number; total?: number };
  free_shipping?: boolean;
  attributes?: Array<{ id?: string; name?: string; value?: string }>;
}

/** Lowercase, accent-free, dash-separated: "Estación hogar" -> "estacion-hogar". */
function slugify(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

/**
 * MercadoLibre only publishes a numeric seller id for some listings — plenty of storefronts show up
 * with a name and no id. Falling back to a single `ml:unknown` for all of them used to merge every
 * nameless-id seller into one "store", hiding real competition between distinct sellers. The name
 * slug keeps them apart; only a listing with neither id nor name collapses into `ml:unknown`.
 */
export function mlSellerKey(seller: { id?: number; name?: string } | undefined): string {
  if (typeof seller?.id === "number" && Number.isFinite(seller.id)) return `ml:${seller.id}`;
  const slug = slugify(String(seller?.name || "").trim());
  return slug ? `ml:n:${slug}` : "ml:unknown";
}

const conditionOf = (value: string | undefined): RetailListing["condition"] => {
  const normalized = (value || "").toLowerCase();
  if (normalized === "new" || normalized === "nuevo") return "new";
  if (normalized === "used" || normalized === "usado") return "used";
  if (normalized.includes("refurb") || normalized.includes("reacondicionado")) return "refurbished";
  return "unknown";
};

export function mlToListing(result: MlResult, observedAt: string): RetailListing | null {
  const id = String(result.id || "").trim();
  const title = String(result.title || "").trim();
  const amount = Number(result.price?.amount);
  const currency = String(result.price?.currency || "").toUpperCase();
  const url = String(result.permalink || "").trim();
  if (!id || !title || !url || !Number.isFinite(amount) || amount <= 0) return null;
  if (currency !== "UYU" && currency !== "USD") return null;

  const attributes: Record<string, string> = {};
  for (const attribute of result.attributes || []) {
    const key = String(attribute.id || attribute.name || "").trim();
    const value = String(attribute.value ?? "").trim();
    if (key && value) attributes[key] = value;
  }

  return {
    listingId: `ml:${id}`,
    source: "mercadolibre",
    sellerKey: mlSellerKey(result.seller),
    sellerName: String(result.seller?.name || "Mercado Libre").trim(),
    channel: "marketplace",
    title,
    url,
    price: amount,
    currency,
    condition: conditionOf(result.condition),
    available: true,
    image: result.image || null,
    brand: attributes.BRAND || "",
    model: attributes.MODEL || attributes.ALPHANUMERIC_MODEL || attributes.DETAILED_MODEL || "",
    catalogId: result.catalog_product_id ? String(result.catalog_product_id) : null,
    attributes,
    rating: Number.isFinite(Number(result.reviews?.rating)) ? Number(result.reviews?.rating) : null,
    ratingCount: Number(result.reviews?.total) || 0,
    location: result.seller?.city || null,
    freeShipping: typeof result.free_shipping === "boolean" ? result.free_shipping : null,
    officialStore: Boolean(result.seller?.official_store),
    listPrice: listPriceOf(amount, result.price?.original_amount),
    observedAt,
  };
}

async function searchPage(params: Record<string, string>): Promise<MlResult[]> {
  const query = new URLSearchParams({ country: "UY", limit: String(PAGE_SIZE), ...params });
  const response = await fetchJson<MlSearchResponse>(`${API_BASE}/search?${query}`, {
    timeoutMs: 45_000,
    retries: 2,
    unthrottled: true,
  });
  return response?.results ?? [];
}

interface MlScan {
  params: Record<string, string>;
  spec: CategorySpec;
  /** A category page is already narrow, so the title filter there is the laxer one. */
  fromCategory: boolean;
  /** Pages of this scan; the run's own cap when absent. */
  maxPages?: number;
}

/**
 * Text searches and category scans for every spec, interleaved so that a run cut short by
 * {@link maxScans} loses the tail of the list rather than one whole category. Callers order the
 * specs by how much they matter; here we only make sure the first query of the last category
 * outranks the eighth query of the first.
 */
function planScans(specs: readonly CategorySpec[]): MlScan[] {
  const perSpec = specs.map((spec) => {
    const scans: MlScan[] = (spec.mlQueries ?? []).map((q) => ({ params: { q }, spec, fromCategory: false }));
    for (const category of spec.mlCategories ?? []) {
      scans.push({ params: { q: spec.mlCategoryQuery ?? spec.mlQueries?.[0] ?? "", category }, spec, fromCategory: true });
    }
    for (const { params, maxPages } of spec.mlScans ?? []) {
      scans.push({ params: { ...params }, spec, fromCategory: "category" in params, maxPages });
    }
    return scans;
  });
  const plan: MlScan[] = [];
  for (let round = 0; ; round++) {
    const slice = perSpec.map((scans) => scans[round]).filter((scan): scan is MlScan => Boolean(scan));
    if (!slice.length) break;
    plan.push(...slice);
  }
  return plan;
}

/**
 * Optional limits a caller can put on one harvest. Both can only LOWER what the harvester does and
 * both default to "unchanged", so chairs, equipar, phones and movilidad (which pass nothing) run
 * exactly as before. Code-path options, not pm2 env vars, for the reason `HarvestOptions.maxStoreQueries`
 * gives in classes/retail/harvest.ts.
 */
export interface MlHarvestLimits {
  /** Result pages per search; can only LOWER RETAIL_ML_MAX_PAGES/CHAIR_ML_MAX_PAGES (default 4). */
  maxPagesPerQuery?: number;
  /** Epoch ms. No new page request starts at or after it. */
  deadlineAt?: number;
}

export async function harvestMercadoLibre(
  specs: readonly CategorySpec[],
  maxScans = Number(process.env.RETAIL_ML_MAX_SCANS || 0) || Infinity,
  limits: MlHarvestLimits = {}
): Promise<RetailSourceResult> {
  const observedAt = new Date().toISOString();
  const byId = new Map<string, RetailListing>();
  let reachable = false;
  let pages = 0;
  let rejected = 0;

  const pagesPerQuery =
    (limits.maxPagesPerQuery ?? 0) > 0
      ? Math.min(MAX_PAGES_PER_QUERY, Math.floor(limits.maxPagesPerQuery!))
      : MAX_PAGES_PER_QUERY;
  const deadlineAt = Number.isFinite(limits.deadlineAt) ? limits.deadlineAt! : null;
  // How many budgeted searches got their first page, so a clock cut can say how many it skipped.
  let started = 0;
  let clockCut = false;

  const plan = planScans(specs);
  const budgeted = plan.slice(0, maxScans);

  scans: for (const scan of budgeted) {
    const scanPages = Math.min(scan.maxPages ?? pagesPerQuery, (limits.maxPagesPerQuery ?? 0) > 0 ? pagesPerQuery : Infinity);
    for (let page = 0; page < scanPages; page++) {
      // Checked before every page, never in the middle of one: a page already asked for finishes.
      if (deadlineAt !== null && Date.now() >= deadlineAt) {
        clockCut = true;
        break scans;
      }
      if (page === 0) started++;
      const results = await searchPage({ ...scan.params, offset: String(page * PAGE_SIZE) });
      pages++;
      if (results.length) reachable = true;
      for (const result of results) {
        const listing = mlToListing(result, observedAt);
        if (!listing) continue;
        const accept = scan.fromCategory
          ? scan.spec.acceptFromCategory ?? ((title: string) => scan.spec.accept(title))
          : (title: string) => scan.spec.accept(title);
        if (!accept(listing.title, listing.attributes)) {
          rejected++;
          continue;
        }
        listing.attributes.CATEGORY_SPEC = scan.spec.key;
        const existing = byId.get(listing.listingId);
        if (!existing || listing.price < existing.price) byId.set(listing.listingId, listing);
      }
      if (results.length < PAGE_SIZE) break;
    }
  }

  const skipped = plan.length - budgeted.length;
  const clock = clockCut ? `, corte por reloj: ${budgeted.length - started} búsquedas sin leer` : "";
  return {
    listings: [...byId.values()],
    ok: reachable,
    note: reachable
      ? `${pages} páginas, ${rejected} descartadas por título${skipped ? `, ${skipped} búsquedas fuera de presupuesto` : ""}${clock}`
      : `sin respuesta de ${API_BASE}${clock}`,
  };
}
