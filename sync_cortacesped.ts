// Daily harvest for /cortadoras-de-cesped-uruguay: tractores cortacésped, cortadoras de césped and
// robots, from MercadoLibre, Facebook Marketplace and five Uruguayan storefronts (Sodimac, Elsue,
// Kroser, Equus, Grupo Dos). Hyundai Herramientas was measured and left out: it hides prices from visitors.
//
// The fourth consumer of the equipar catalog machinery through an injected registry
// (classes/cortacesped/registry.ts): same shared harvester, same unit guard, same per-item band
// (`buildEquiparListings`), so a row this job publishes is a row the band accepted. What is its own:
// the ficha read from each advert's text (classes/cortacesped/specs.ts), the department, the price in
// dollars for the filter, and the typical price per kind in the meta.
//
// Same two properties as movilidad: a source that fails degrades the run instead of failing it, and
// a run that published almost nothing never overwrites a directory that was right yesterday.
//
// `--dry-run` never connects; `--json=<file>` writes `{ meta, items }` for a dev preview.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { writeFileSync } from "node:fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { buildEquiparCatalog, uncoveredCategories } from "./classes/equipar/catalog";
import { buildEquiparListings } from "./classes/equipar/listings";
import { specsFor } from "./classes/equipar/classify";
import { CORTACESPED_CATEGORIES, CORTACESPED_STORE_KEYS } from "./classes/cortacesped/registry";
import { descriptionsById, enrichCortacespedRow, summaryOf } from "./classes/cortacesped/build";
import {
  CORTACESPED_FRESH_DAYS,
  countFreshListings,
  repairCortacespedListingsTitles,
  saveCortacespedListings,
  saveCortacespedMeta,
} from "./classes/cortacesped/store";
import type { CortacespedListingRow, CortacespedMeta } from "./classes/cortacesped/types";
import { recordTitleContacts } from "./classes/advertcontacts/harvest";
import { recordStoreDescriptions } from "./classes/advertdescriptions/store";
import { recordPricewatch } from "./classes/pricewatch/record";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";
import { harvestRetail } from "./classes/retail/harvest";
import { fbSearchesFor } from "./classes/retail/sources/facebook";
import { retailStores } from "./classes/retail/stores";
import { applyUnitGuard } from "./classes/retail/unitGuard";
import { applyFacebookCurrency, currencyInferred } from "./classes/retail/fbCurrency";

/**
 * Budgets for the shared bridges. 26 MercadoLibre scans (up to 4 pages each) cover the three ML
 * categories plus the brand/condition searches that page past a category's 200-result ceiling;
 * Marketplace reads the whole plan (each wording, its price bands and, for riders and push mowers,
 * the interior anchors: 34 lists since 2026-12-19, when the 10 Montevideo-anchored ones left the
 * interior to whatever Facebook ranked in) at the depth movilidad measured. The anchors are narrow
 * lists that mostly end on their first page, so 45 minutes is room, not the expected time.
 */
const ML_MAX_SCANS = 26;
const FB_MAX_QUERIES = CORTACESPED_CATEGORIES.reduce((n, category) => n + fbSearchesFor(specsFor([category])[0]).length, 0);
const FB_DEPTH = { maxScrolls: 30, minutes: 45 } as const;
const STORE_MAX_QUERIES = 6;

/** A run that published fewer than this fraction of what is fresh in the directory is an outage. */
const THIN_RUN_FLOOR = 0.4;

const argValue = (name: string): string | null => {
  const hit = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : null;
};

export async function main(): Promise<void> {
  if (!process.env.APP_MONGO_URI && process.env.MONGO_URI) {
    process.env.APP_MONGO_URI = process.env.MONGO_URI;
  }
  const dryRun = process.argv.includes("--dry-run");
  const jsonOut = argValue("--json");
  const noFacebook = process.argv.includes("--no-facebook");

  if (!dryRun && !appDbConfigured()) {
    throw new Error("[cortacesped] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong database");
  }
  if (dryRun) console.log("[cortacesped] --dry-run: no se toca ninguna base");

  const startedAt = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const specs = specsFor(CORTACESPED_CATEGORIES).map((spec) => (noFacebook ? { ...spec, fbQueries: [] } : spec));

  const [harvest, usdUyu, freshCount] = await Promise.all([
    harvestRetail({
      stores: retailStores(CORTACESPED_STORE_KEYS),
      specs,
      fast: false,
      maxMlScans: ML_MAX_SCANS,
      maxFbQueries: FB_MAX_QUERIES,
      fbRotation: 0,
      fbDepth: FB_DEPTH,
      maxStoreQueries: STORE_MAX_QUERIES,
    }),
    fetchUsdUyuRate(),
    dryRun ? Promise.resolve(0) : countFreshListings(today),
  ]);

  for (const run of harvest.runs) {
    console.log(`[cortacesped] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(20)} ${run.listings} avisos :: ${run.note}`);
  }
  if (!usdUyu) {
    throw new Error("[cortacesped] no USD reference rate — refusing to publish prices that cannot be compared");
  }

  // A Marketplace advert Facebook marks sold, reserved or paused (classes/fbphotos/unavailable.ts)
  // leaves before anything is built, so the bands, the summary and pricewatch see the same set.
  const unavailable = dryRun ? new Map() : await loadFacebookUnavailable();
  const available = dropUnavailableFacebook(harvest.listings, unavailable);
  if (available.dropped) console.log(`[cortacesped] facebook no disponibles fuera: ${available.dropped}`);

  const guarded = applyUnitGuard(available.kept, usdUyu);
  for (const drop of guarded.dropped) {
    console.log(
      `[cortacesped] unidad: ${drop.sellerKey} en ${drop.spec} mediana $${drop.storeMedianUyu} contra $${drop.mlMedianUyu} de ML — descartada`
    );
  }
  // Marketplace says UYU unless the seller picks otherwise, and a used ride-on is priced in dollars:
  // "Tractor cortacésped Poulan Pro 42\"" at "$U 2 900" (18/12/2026) read as US$ 68, fell under the
  // tractor floor and never reached the directory — no Facebook tractor under ~$U 21.000 could. A title
  // that says dollars is dollars; a price that only makes sense in dollars against MercadoLibre's
  // median for the same category is read as dollars, marked as deduced and kept out of every band
  // (classes/retail/fbCurrency.ts, the reader equipar and movilidad already use).
  const fbCurrency = applyFacebookCurrency(guarded.listings, usdUyu);
  if (fbCurrency.said || fbCurrency.inferred)
    console.log(
      `[cortacesped] moneda de Marketplace: ${fbCurrency.said} en dólares por el título, ${fbCurrency.inferred} por el monto (deducidos, fuera de las bandas)`
    );
  const listings = fbCurrency.listings;

  const items = buildEquiparCatalog({
    listings: listings.filter((listing) => !currencyInferred(listing)),
    usdUyu,
    registry: CORTACESPED_CATEGORIES,
  });
  const built = buildEquiparListings({ listings, usdUyu, registry: CORTACESPED_CATEGORIES });
  const descriptions = descriptionsById(listings);
  const rows = built.rows
    .map((row) => enrichCortacespedRow(row, usdUyu, descriptions.get(row.listingId)))
    .filter((row): row is CortacespedListingRow => Boolean(row));
  const published = rows.filter((row) => !row.suspect);

  const meta: CortacespedMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: published.length,
    counts: {
      store: published.filter((row) => row.source === "store").length,
      mercadolibre: published.filter((row) => row.source === "mercadolibre").length,
      facebook: published.filter((row) => row.source === "facebook").length,
      new: published.filter((row) => row.condition === "new").length,
      used: published.filter((row) => row.condition === "used").length,
    },
    runs: harvest.runs,
    summary: summaryOf(published),
    uncovered: uncoveredCategories(items, CORTACESPED_CATEGORIES),
    freshDays: CORTACESPED_FRESH_DAYS,
  };

  console.log(
    `[cortacesped] ${published.length} avisos publicables (${built.rejected} rechazados por la banda, ${built.rows.length - rows.length} bajo el piso de precio, ${built.suspect} sospechosos) de ${listings.length} leídos, ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  if (jsonOut) {
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows }, null, 1));
    console.log(`[cortacesped] escrito ${jsonOut}`);
  }
  if (dryRun) return;

  // A first run has nothing fresh stored, so it can never trip this.
  if (freshCount > 0 && published.length < freshCount * THIN_RUN_FLOOR) {
    throw new Error(
      `[cortacesped] sólo ${published.length} avisos contra ${freshCount} vigentes — se conserva el directorio anterior`
    );
  }

  await recordTitleContacts(listings, "cortacesped");
  await recordStoreDescriptions(listings, "cortacesped");
  const saved = await saveCortacespedListings(rows, today);
  console.log(`[cortacesped] avisos: ${saved.written} escritos, ${saved.pruned} podados`);
  // Saving unmarked the rows kept; the ones dropped get their verdict back, so a mark the photo
  // job failed to write (or wrote out of order) is repaired by this run (fbphotos/unavailable.ts).
  const remarked = await markDroppedFacebookRows("cortacespedlistings", available.droppedIds, unavailable);
  if (remarked) console.log(`[cortacesped] facebook no disponibles marcadas: ${remarked}`);
  await saveCortacespedMeta(meta);

  // Own try/catch: an advert this run did not read again keeps its stored title, contact included
  // (classes/retail/fbTitleStore.ts); failing to clean it must not cost the directory just saved.
  try {
    const cleaned = await repairCortacespedListingsTitles(today);
    if (cleaned) console.log(`[cortacesped] títulos guardados sin contacto: ${cleaned}`);
  } catch (error) {
    console.error("[cortacesped] no se pudieron limpiar los títulos guardados", error);
  }

  // Own try/catch: a failure recording price history must never cost the directory just saved.
  try {
    const pw = await recordPricewatch(listings, "cortacesped");
    console.log(`[cortacesped] pricewatch ${pw.written} ofertas, ${pw.pruned} vencidas borradas`);
  } catch (error) {
    console.error("[cortacesped] no se pudo registrar el historial de precios", error);
  }
}

if (require.main === module) {
  const dryRun = process.argv.includes("--dry-run");
  main()
    .then(async () => {
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(0);
    })
    .catch(async (error) => {
      console.error("[cortacesped] fallo", error);
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(1);
    });
}
