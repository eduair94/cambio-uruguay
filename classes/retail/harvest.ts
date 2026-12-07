// Runs every source and reports what each one produced. A source that fails degrades the run, it
// never fails it: the caller keeps yesterday's offers for that seller and the page shows the gap
// instead of pretending the catalogue is complete.
//
// The shape that matters here: a storefront is swept ONCE and every product is offered to every
// category spec. Reading a 40k-URL sitemap costs the same whether one category is looking or forty
// are, so household goods ride along with chairs at no extra request. MercadoLibre and Facebook are
// the opposite — they are searched per term, so they scale with the number of categories and take a
// budget.
import { harvestFacebookMarketplace, type RetailFacebookDepth } from "./sources/facebook";
import { harvestFenicioStore } from "./sources/fenicio";
import { harvestSodimacStore } from "./sources/sodimac";
import { harvestMercadoLibre } from "./sources/mercadolibre";
import { harvestShopifyStore } from "./sources/shopify";
import { harvestVtexStore } from "./sources/vtex";
import { harvestWooStore } from "./sources/woocommerce";
import type {
  CategorySpec,
  RetailListing,
  RetailSourceResult,
  RetailStore,
  RetailStoreAdapter,
  StoreHarvestOptions,
} from "./types";

export interface RetailSourceRun {
  key: string;
  label: string;
  adapter: string;
  listings: number;
  ok: boolean;
  note: string;
}

export interface RetailHarvest {
  listings: RetailListing[];
  runs: RetailSourceRun[];
}

export interface HarvestOptions {
  stores: readonly RetailStore[];
  specs: readonly CategorySpec[];
  /**
   * The hourly pass: MercadoLibre, Facebook and the JSON catalogues only.
   *
   * A Fenicio store is read by opening one product page at a time — hundreds of requests across
   * small Uruguayan shops. Fine once a day, abusive every hour, so the hourly refresh leaves them
   * to the daily run and keeps the stored offers until then.
   */
  fast?: boolean;
  /** Cap on MercadoLibre searches for this run. Unlimited when absent. */
  maxMlScans?: number;
  /** Cap on Facebook Marketplace searches for this run. Unlimited when absent. */
  maxFbQueries?: number;
  /** Which slice of the Marketplace plan a capped run reads (see RetailFacebookOptions.rotation). */
  fbRotation?: number;
  /** A deeper Marketplace read for the daily run (see RetailFacebookDepth); the hourly ignores it. */
  fbDepth?: RetailFacebookDepth;
  /**
   * Cap on distinct search terms per storefront that searches server-side (WooCommerce, VTEX).
   * Absent keeps each adapter's env default (24), which is what the chair directory runs on.
   *
   * It is a code-path option and not a pm2 env var on purpose: scripts/deploy-backend.sh only
   * recreates a registered app when its cron changes, so an env added to ecosystem.config.js never
   * reaches the VPS and the cap would silently stay at 24.
   */
  maxStoreQueries?: number;
  /**
   * Result pages per MercadoLibre search for this run; can only lower the env default (4). Absent
   * keeps it. A code-path option, not a pm2 env, for the same reason as `maxStoreQueries`.
   */
  mlMaxPagesPerQuery?: number;
  /**
   * Epoch ms after which no new MercadoLibre page starts (a page already asked for finishes). Absent
   * means no clock. A code-path option, not a pm2 env, for the same reason as `maxStoreQueries`.
   */
  mlDeadlineAt?: number;
}

/** A store's `adapter` is the only thing that decides how it is read. */
const HARVESTERS: Record<
  RetailStoreAdapter,
  (store: RetailStore, specs: readonly CategorySpec[], options: StoreHarvestOptions) => Promise<RetailSourceResult>
> = {
  fenicio: harvestFenicioStore,
  shopify: harvestShopifyStore,
  woocommerce: harvestWooStore,
  vtex: harvestVtexStore,
  sitemap: harvestFenicioStore,
  sodimac: harvestSodimacStore,
};

const safely = async (task: () => Promise<RetailSourceResult>): Promise<RetailSourceResult> => {
  try {
    return await task();
  } catch (error) {
    return { listings: [], ok: false, note: `error: ${(error as Error).message}`.slice(0, 200) };
  }
};

export async function harvestRetail(options: HarvestOptions): Promise<RetailHarvest> {
  const { stores, specs, fast = false } = options;
  const listings: RetailListing[] = [];
  const runs: RetailSourceRun[] = [];

  const record = (key: string, label: string, adapter: string, result: RetailSourceResult): void => {
    listings.push(...result.listings);
    runs.push({
      key,
      label,
      adapter,
      listings: result.listings.length,
      ok: result.ok,
      note: result.note,
    });
  };

  record(
    "mercadolibre",
    "Mercado Libre Uruguay",
    "mercadolibre",
    await safely(() =>
      harvestMercadoLibre(specs, options.maxMlScans, {
        maxPagesPerQuery: options.mlMaxPagesPerQuery,
        deadlineAt: options.mlDeadlineAt,
      })
    )
  );

  // A caller whose every spec declares `fbQueries: []` (celulares: Marketplace titles almost never
  // carry brand+family+storage, so nothing there could ever pass `accept` — see
  // classes/phones/spec.ts's own comment) has nothing for this source to search. Calling it anyway
  // would report a permanent `ok:false "no disponible"` line with no real search behind it, which
  // reads as an outage on every single run forever. equipar and chairs are unaffected: every one of
  // their categories/specs declares real `fbQueries`, so `wantsFacebook` is true for them exactly as
  // it always was.
  const wantsFacebook = specs.some((spec) => (spec.fbQueries?.length ?? 0) > 0);
  if (wantsFacebook) {
    record(
      "facebook",
      "Facebook Marketplace",
      "facebook",
      await safely(() => harvestFacebookMarketplace(specs, options.maxFbQueries, { fast, rotation: options.fbRotation, depth: options.fbDepth }))
    );
  }

  for (const store of stores) {
    if (fast && (store.adapter === "fenicio" || store.adapter === "sitemap")) {
      runs.push({
        key: store.key,
        label: store.name,
        adapter: store.adapter,
        listings: 0,
        ok: true,
        note: "omitida en el refresco horario; se actualiza en la corrida diaria",
      });
      continue;
    }
    const result = await safely(() =>
      HARVESTERS[store.adapter](store, specs, { maxQueries: options.maxStoreQueries })
    );
    record(store.key, store.name, store.adapter, result);
  }

  return { listings, runs };
}
