// Shared vocabulary for reading Uruguayan retail.
//
// This module started life inside `classes/chairs`, where every adapter had the word "silla"
// compiled into it at exactly one point. Nothing else about reading a Fenicio sitemap, a Shopify
// `products.json` or a Marketplace search is about chairs, so the category is now injected as a
// {@link CategorySpec} and the plumbing is shared. `classes/chairs` and `classes/equipar` are both
// consumers; neither owns the pipes.

export type RetailMarketSource = "mercadolibre" | "facebook" | "store";

export type RetailChannel = "marketplace" | "local-store" | "importer" | "classifieds";

/** A single price observation: one product, at one seller, at one moment. */
export interface RetailListing {
  /** Stable across runs: `ml:MLU123`, `store:bertoni:<sku>`, `fb:<id>`. */
  listingId: string;
  source: RetailMarketSource;
  /** Registry key of the store, or the marketplace id. */
  sellerKey: string;
  sellerName: string;
  channel: RetailChannel;
  title: string;
  url: string;
  price: number;
  currency: "UYU" | "USD";
  condition: "new" | "refurbished" | "used" | "unknown";
  available: boolean;
  image: string | null;
  brand: string;
  model: string;
  /** Marketplace catalog id (MercadoLibre `catalog_product_id`), when the source has one. */
  catalogId: string | null;
  attributes: Record<string, string>;
  rating: number | null;
  ratingCount: number;
  location: string | null;
  freeShipping: boolean | null;
  officialStore: boolean;
  /**
   * The crossed-out price the seller shows beside the real one, when it is genuinely above it.
   * `null`/absent means there is none — Fenicio, the structured-data adapter and Facebook never
   * see a reference price, so they leave this undefined rather than fabricate one.
   */
  listPrice?: number | null;
  /** The store's own text, as published (HTML included); classes/advertdescriptions cleans and keeps it. */
  description?: string;
  observedAt: string;
}

/** Per-run knobs a caller hands a storefront adapter. Adapters that do not search ignore them. */
export interface StoreHarvestOptions {
  /**
   * Distinct search terms sent to a store that filters server-side (WooCommerce, VTEX). Absent means
   * the adapter's env default (RETAIL_WOO_MAX_QUERIES / RETAIL_VTEX_MAX_QUERIES, then 24), which is
   * what the chair directory runs on.
   */
  maxQueries?: number;
}

export interface RetailSourceResult {
  listings: RetailListing[];
  ok: boolean;
  note: string;
}

/**
 * `sitemap` is the Fenicio reader pointed at any store's own sitemap (`RetailStore.sitemapUrl`): it
 * never needed anything Fenicio-specific beyond the sitemap path, since every PDP is read through its
 * schema.org data. `sodimac` reads the search results Sodimac's own Next.js page embeds.
 */
export type RetailStoreAdapter = "fenicio" | "shopify" | "woocommerce" | "vtex" | "sitemap" | "sodimac";

export interface RetailStore {
  key: string;
  name: string;
  baseUrl: string;
  adapter: RetailStoreAdapter;
  channel: RetailChannel;
  /**
   * Only a fallback for the sanity check — the real currency is read from the storefront at run
   * time. A store whose currency cannot be established is skipped, never guessed: publishing a
   * USD price as UYU (or the reverse) is a 40x error.
   */
  expectCurrency?: "UYU" | "USD";
  /** Shopify only: restrict the scan to these collection handles instead of the whole catalogue. */
  collections?: string[];
  /**
   * Shopify only, default `false`. Some storefronts (voltbike, loopbikes — e-bike/e-scooter
   * specialists) name the PRODUCT TYPE ("Bicicleta Eléctrica", "Motopatín Eléctrico") only in
   * Shopify's own `product_type` field, never in the product's own title ("SuperVolt", "Loop
   * Cruiser"). `matchesCategory()` (classes/equipar/classify.ts) tests `include` against the title
   * only, by design, so those listings are invisible to any category spec no matter how the include
   * regex is written. When this is `true`, `harvestShopifyStore` prepends a non-empty `product_type`
   * to the title BEFORE classifying and publishing it ("Bicicleta Eléctrica SuperVolt") — unless the
   * title already names the type. It is opt-in and per-store on purpose: `product_type` is exactly as
   * trustworthy as the merchant typed it, so a store gets this only after being measured (see
   * classes/movilidad/registry.ts and classes/retail/stores.ts) — a bare "Accesorio" or "Repuesto"
   * product_type still has to clear `exclude`, same as any other listing.
   */
  productTypeInTitle?: boolean;
  /**
   * WooCommerce only: the User-Agent for this shop, in place of the shared browser one. For a server
   * that closes the connection on a client that says it is Chrome and is not, and answers a client
   * that says who it is.
   */
  userAgent?: string;
  /** `sitemap` adapter only: the store's product sitemap (or its index). */
  sitemapUrl?: string;
  enabled: boolean;
  note?: string;
}

/**
 * What a consumer wants out of the market. Everything category-specific lives here so the adapters
 * stay ignorant of what they are fetching.
 *
 * `accept` is the whole contract with a storefront adapter: it is asked once per product, and a
 * `false` drops the row. `urlHint` is a cost control, not a filter — a storefront sitemap can hold
 * 40k URLs and fetching every product page to find out it is a doormat is the expensive mistake.
 */
export interface CategorySpec {
  /** Identifies the spec in logs. */
  key: string;
  /** Is this product one of ours? `context` carries description/category/tags when the source has them. */
  accept: (title: string, context?: string) => boolean;
  /** Cheap pre-filter over product URLs before any PDP is fetched. Matches everything when absent. */
  urlHint?: RegExp;
  /**
   * Search terms for storefronts that filter server-side (the WooCommerce Store API), so a whole
   * catalogue is never pulled. Absent means "scan everything the store lists".
   */
  storeQueries?: readonly string[];
  /** MercadoLibre free-text searches. */
  mlQueries?: readonly string[];
  /** MercadoLibre category ids scanned alongside the text searches, so nothing niche is missed. */
  mlCategories?: readonly string[];
  /**
   * MercadoLibre listings read as they are, to the end (up to `maxPages`, 50 rows each), after every
   * other search of the spec. For what the searches above never reach: «celular» ranks the new
   * phones first, so the 1,900 used ones need their own `condition=used` read.
   */
  mlScans?: ReadonlyArray<{ readonly params: Readonly<Record<string, string>>; readonly maxPages: number }>;
  /** Free text sent along with a category scan. Defaults to the first `mlQueries` entry. */
  mlCategoryQuery?: string;
  /**
   * Accepts a listing that came from a scanned ML *category* rather than a text query. Category
   * pages are already narrow, so this is usually laxer than {@link accept}. Defaults to `accept`.
   */
  acceptFromCategory?: (title: string, attributes: Record<string, string>) => boolean;
  /** Facebook Marketplace searches. */
  fbQueries?: readonly string[];
  /**
   * The first `fbQueries` wording read again split by Marketplace's own price filter (pesos,
   * `[min, max]`). A search is a ranking Facebook cuts at a few hundred cards, so each band reaches
   * as deep as the whole search did (see classes/facebook/search.ts, `params`).
   */
  fbPriceBands?: ReadonlyArray<readonly [number, number]>;
  /**
   * Places where the first `fbQueries` wording is read again within Marketplace's radius (see
   * classes/facebook/anchors.ts). Every other search is anchored on Montevideo, so an advert in
   * the interior only showed up when Facebook happened to rank it in.
   */
  fbAnchors?: readonly string[];
  /**
   * Whether the category publishes a used band. Marketplace only feeds the used side, so its plan
   * reads these first and a category that advises against buying used (a mattress) after them.
   * Absent = true.
   */
  usedOk?: boolean;
}
