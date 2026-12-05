// Runs every source and reports what each one produced. A source that fails degrades the run,
// it never fails it: the directory keeps yesterday's offers for that seller and the page shows the
// gap instead of pretending the catalogue is complete.
import type { ChairListing, ChairSourceRun } from "../types";
import { harvestFacebookMarketplace } from "./facebook";
import { harvestFenicioStore } from "./fenicio";
import { harvestMercadoLibre, type ChairSourceResult } from "./mercadolibre";
import { enabledChairStores, type ChairStore, type ChairStoreAdapter } from "./registry";
import { harvestShopifyStore } from "./shopify";
import { harvestSodimacStore } from "./sodimac";
import { harvestVtexStore } from "./vtex";
import { harvestWooStore } from "./woocommerce";

export interface ChairHarvest {
  listings: ChairListing[];
  runs: ChairSourceRun[];
}

/** A store's `adapter` is the only thing that decides how it is read. */
const HARVESTERS: Record<ChairStoreAdapter, (store: ChairStore) => Promise<ChairSourceResult>> = {
  fenicio: harvestFenicioStore,
  shopify: harvestShopifyStore,
  woocommerce: harvestWooStore,
  vtex: harvestVtexStore,
  // A Fenicio store whose product list is a plain sitemap (classes/retail/sources/fenicio.ts).
  sitemap: harvestFenicioStore,
  sodimac: harvestSodimacStore,
};

const safely = async (task: () => Promise<ChairSourceResult>): Promise<ChairSourceResult> => {
  try {
    return await task();
  } catch (error) {
    return { listings: [], ok: false, note: `error: ${(error as Error).message}`.slice(0, 200) };
  }
};

/**
 * fast is the hourly pass: MercadoLibre and the JSON catalogues only.
 *
 * The Fenicio stores are read by opening one product page per chair — around 900 requests
 * across five small Uruguayan shops. Fine once a day, abusive every hour, so the hourly
 * refresh leaves them to the daily run and keeps yesterday's store offers until then.
 */
export async function harvestChairMarket(fast = false): Promise<ChairHarvest> {
  const listings: ChairListing[] = [];
  const runs: ChairSourceRun[] = [];

  const record = (key: string, label: string, adapter: string, result: ChairSourceResult): void => {
    listings.push(...result.listings);
    runs.push({
      key,
      label,
      adapter,
      listings: result.listings.length,
      chairs: new Set(result.listings.map((listing) => listing.title.toLowerCase())).size,
      ok: result.ok,
      note: result.note,
    });
  };

  record("mercadolibre", "Mercado Libre Uruguay", "mercadolibre", await safely(harvestMercadoLibre));
  record("facebook", "Facebook Marketplace", "facebook", await safely(() => harvestFacebookMarketplace(fast)));

  for (const store of enabledChairStores()) {
    // Shopify, WooCommerce and VTEX are one JSON request per page; only the Fenicio page-by-page
    // sweep is too heavy to repeat hourly.
    if (fast && (store.adapter === "fenicio" || store.adapter === "sitemap")) {
      runs.push({
        key: store.key,
        label: store.name,
        adapter: store.adapter,
        listings: 0,
        chairs: 0,
        ok: true,
        note: "omitida en el refresco horario; se actualiza en la corrida diaria",
      });
      continue;
    }
    const result = await safely(() => HARVESTERS[store.adapter](store));
    record(store.key, store.name, store.adapter, result);
  }

  return { listings, runs };
}
