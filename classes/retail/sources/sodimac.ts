// Sodimac Uruguay (sodimac.com.uy), the Falabella storefront. Its category pages are rendered by the
// browser, but its SEARCH page is server-rendered by Next.js and embeds the whole result list in
// `__NEXT_DATA__` (`props.pageProps.searchProps.searchData`): name, brand, model, prices with their
// currency, photos and the "highlights" table. That JSON is the page's own contract with its client,
// so we read it instead of markup — the same rule every other adapter follows.
//
// Measured 2026-12-04: `search?Ntt=cortadora de cesped` → 16 results, `Ntt=tractor cortacesped` → 19
// (three Forest & Garden riding mowers titled just "Tractor 18 hp T18/100"), 40 per page, prices in
// USD except accessories in "$". robots.txt does not disallow /sodimac-uy/search.
import { flaresolverrGet } from "../../flaresolverr";
import { fetchText } from "../net";
import type { CategorySpec, RetailListing, RetailSourceResult, RetailStore, StoreHarvestOptions } from "../types";

const MAX_PAGES = 3;
const DEFAULT_MAX_QUERIES = 8;
/** One page solved through a real browser: measured 5–17 s, so 45 s leaves room for one retry node. */
const SOLVER_BUDGET_MS = 45_000;

interface SodimacPrice {
  type?: string;
  symbol?: string;
  priceWithoutFormatting?: number;
}

interface SodimacResult {
  productId?: string;
  skuId?: string;
  displayName?: string;
  brand?: string;
  model?: string;
  prices?: SodimacPrice[];
  mediaUrls?: string[];
  highlights?: Array<{ key?: string; value?: string }>;
}

interface SodimacSearchData {
  results?: SodimacResult[];
  pagination?: { count?: number; perPage?: number; currentPage?: number };
}

/** "Cortadora de pasto eléctrica 1600 W" → "cortadora-de-pasto-electrica-1600-w" (the store's own URL shape). */
export function sodimacSlug(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function parseSodimacSearch(html: string): SodimacSearchData | null {
  const match = /<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/.exec(html);
  if (!match) return null;
  try {
    const data = JSON.parse(match[1]!) as {
      props?: { pageProps?: { searchProps?: { searchData?: SodimacSearchData } } };
    };
    return data.props?.pageProps?.searchProps?.searchData ?? null;
  } catch {
    return null;
  }
}

const currencyOf = (symbol: string | undefined): "USD" | "UYU" | null =>
  symbol === "USD" || symbol === "U$S" ? "USD" : symbol === "$" || symbol === "UYU" ? "UYU" : null;

/**
 * The price a buyer pays without a store card. `INTERNET` and `EVENT` are open to anyone; `NORMAL` is
 * the shelf price, kept as the crossed-out reference when it is genuinely higher. Any other type
 * (`AB`, `CMR`…) is a card or loyalty price we cannot verify is open to everyone, so it is ignored:
 * publishing it would make Sodimac look cheaper than it is for most buyers.
 */
export function sodimacPrice(prices: readonly SodimacPrice[]): {
  price: number;
  currency: "USD" | "UYU";
  listPrice: number | null;
} | null {
  const usable = (type: string) =>
    prices.find((row) => row.type === type && (row.priceWithoutFormatting ?? 0) > 0 && currencyOf(row.symbol));
  const normal = usable("NORMAL");
  const open = usable("INTERNET") ?? usable("EVENT") ?? normal;
  if (!open) return null;
  const currency = currencyOf(open.symbol)!;
  const price = open.priceWithoutFormatting!;
  const listPrice =
    normal && normal !== open && currencyOf(normal.symbol) === currency && normal.priceWithoutFormatting! > price
      ? normal.priceWithoutFormatting!
      : null;
  return { price, currency, listPrice };
}

export function sodimacToListing(
  store: RetailStore,
  result: SodimacResult,
  specKey: string,
  observedAt: string
): RetailListing | null {
  const title = (result.displayName ?? "").replace(/\s+/g, " ").trim();
  const id = result.skuId || result.productId;
  if (!title || !id || !result.productId) return null;
  const priced = sodimacPrice(result.prices ?? []);
  if (!priced) return null;
  const highlights = (result.highlights ?? [])
    .filter((row) => row.key && row.value)
    .map((row) => `${row.key}: ${row.value}`)
    .join(". ");
  return {
    listingId: `store:${store.key}:${id}`,
    source: "store",
    sellerKey: store.key,
    sellerName: store.name,
    channel: store.channel,
    title,
    url: `${store.baseUrl}/sodimac-uy/product/${result.productId}/${sodimacSlug(title)}/${id}/`,
    price: priced.price,
    currency: priced.currency,
    condition: "new",
    available: true,
    image: result.mediaUrls?.[0] ?? null,
    brand: result.brand ?? "",
    model: result.model ?? "",
    catalogId: null,
    attributes: { ...(highlights ? { DESCRIPTION: highlights } : {}), CATEGORY_SPEC: specKey },
    rating: null,
    ratingCount: 0,
    location: null,
    freeShipping: null,
    officialStore: true,
    listPrice: priced.listPrice,
    observedAt,
  };
}

/** One search per distinct store query, up to {@link MAX_PAGES} pages each; the first spec that accepts a result claims it. */
export async function harvestSodimacStore(
  store: RetailStore,
  specs: readonly CategorySpec[],
  options: StoreHarvestOptions = {}
): Promise<RetailSourceResult> {
  const observedAt = new Date().toISOString();
  const queries = [...new Set(specs.flatMap((spec) => spec.storeQueries ?? []))].slice(
    0,
    options.maxQueries ?? DEFAULT_MAX_QUERIES
  );
  const byId = new Map<string, RetailListing>();
  let reachable = false;
  let pages = 0;
  let seen = 0;
  // Cloudflare answers 403 to the VPS (the block is on the client's TLS fingerprint, not the
  // address): the first page a plain request cannot read switches the rest of the run to
  // FlareSolverr, which drives a real browser (classes/flaresolverr.ts).
  let viaSolver = false;
  const load = async (url: string): Promise<SodimacSearchData | null> => {
    if (!viaSolver) {
      const direct = await fetchText(url, { retries: 1 });
      const parsed = direct ? parseSodimacSearch(direct) : null;
      if (parsed) return parsed;
      viaSolver = true;
    }
    const solved = await flaresolverrGet(url, { budgetMs: SOLVER_BUDGET_MS });
    return solved ? parseSodimacSearch(solved) : null;
  };

  for (const query of queries) {
    for (let page = 1; page <= MAX_PAGES; page++) {
      const url = `${store.baseUrl}/sodimac-uy/search?${new URLSearchParams({ Ntt: query, ...(page > 1 ? { page: String(page) } : {}) })}`;
      const data = await load(url);
      pages++;
      if (!data) break;
      reachable = true;
      const results = data.results ?? [];
      seen += results.length;
      for (const result of results) {
        const title = result.displayName ?? "";
        const context = (result.highlights ?? []).map((row) => `${row.key} ${row.value}`).join(" ");
        const spec = specs.find((candidate) => candidate.accept(title, context));
        if (!spec) continue;
        const listing = sodimacToListing(store, result, spec.key, observedAt);
        if (listing) byId.set(listing.listingId, listing);
      }
      const perPage = data.pagination?.perPage ?? 40;
      // `fetchText` already spaces requests to one host (classes/retail/net.ts).
      if (results.length < perPage) break;
    }
  }

  return {
    listings: [...byId.values()],
    ok: reachable,
    note: reachable
      ? `${queries.length} búsquedas, ${pages} páginas${viaSolver ? " (por FlareSolverr)" : ""}, ${seen} resultados, ${byId.size} aceptados`
      : "la búsqueda no devolvió datos",
  };
}
