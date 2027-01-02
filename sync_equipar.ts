// Daily household-market harvest for /equipar-casa-uruguay.
//
// Reads the same Uruguayan retail the chair directory reads — sixteen storefronts through their own
// published contracts, MercadoLibre through the scraper service, Facebook Marketplace through the
// browser service — and turns it into "what does it cost to fill an empty home".
//
// Three deliberate properties:
//   * A source that fails degrades the run, never fails it. Yesterday's prices stay published and
//     the page shows which source is missing.
//   * The run refuses to publish an empty catalogue over a good one. A total outage keeps the last
//     known market rather than blanking the page.
//   * A basket total travels with the list of what could NOT be priced. A total that quietly skips
//     the fridge is lower than the truth and reads as a better deal.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { buildBaskets } from "./classes/equipar/basket";
import { buildEquiparCatalog, uncoveredCategories } from "./classes/equipar/catalog";
import { publishBrandPages } from "./classes/equipar/brandPagesRun";
import { withTitleBrand } from "./classes/equipar/brands";
import { buildEquiparListings } from "./classes/equipar/listings";
import { enrichEquiparRow, withoutEmptyBrand } from "./classes/equipar/specs/enrich";
import { isEquiparFichaCategory } from "./classes/equipar/specs/fields";
import { loadEquiparFichas } from "./classes/equipar/specs/store";
import { equiparSpecs } from "./classes/equipar/classify";
import { EQUIPAR_CATEGORIES } from "./classes/equipar/registry";
import {
  countStoredItems,
  loadEquiparUsed,
  loadPreviousItems,
  loadStoreSnapshot,
  saveEquiparCatalog,
  saveEquiparListings,
  settleEquiparPriceFlags,
  repairEquiparListingsCurrency,
  repairEquiparListingsTitles,
  saveStoreSnapshot,
  withHistory,
} from "./classes/equipar/store";
import type { EquiparMeta } from "./classes/equipar/types";
import { harvestRetail } from "./classes/retail/harvest";
import { fbSearchesFor } from "./classes/retail/sources/facebook";
import { retailStores } from "./classes/retail/stores";
import { applyUnitGuard } from "./classes/retail/unitGuard";
import { applyFacebookCurrency, currencyInferred, facebookCurrencyReference } from "./classes/retail/fbCurrency";
import { EQUIPAR_STORE_KEYS, EQUIPAR_STORE_QUERIES } from "./classes/equipar/budget";
import { mergeStoreSnapshot } from "./classes/equipar/storeSnapshot";
import { withStoredUsed } from "./classes/equipar/usedMarket";
import { recordTitleContacts } from "./classes/advertcontacts/harvest";
import { recordStoreDescriptions } from "./classes/advertdescriptions/store";
import { recordPricewatch } from "./classes/pricewatch/record";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";

/**
 * How many MercadoLibre searches and Marketplace searches one run may spend.
 *
 * Storefronts are swept once and classified against every category, so they do not scale with the
 * catalogue. These two do — they are searched per term — so they take a budget, and the plan is
 * ordered by the registry, which puts the fridge, the washing machine and the mattress first. A run
 * that hits the ceiling loses the tea towels, never the line that decides the total.
 *
 * 72 since 2026-10-20: the sommier row brought its own two searches, and at 70 they would have come
 * out of the tail (the daily run lost "ventilador de techo" and "estufa electrica", the hourly one
 * "aspiradora"). Every category that was searched before is still searched, in the same run.
 */
const ML_BUDGET = Number(process.env.EQUIPAR_ML_MAX_SCANS || 72);
/**
 * Marketplace searches per run. Until 2026-10-11 the daily run read 26 of the plan's 47 and every
 * hourly run the same first 13, so the twelve categories from acolchado on had no Marketplace offer
 * at all. The daily run now reads the whole plan; the hourly one keeps 13 but reads a different slice
 * every hour (`fbRotation`). Since 2026-12-19 heladera, lavarropas and cocina are also read from the
 * interior's department capitals (`fbAnchors`, classes/facebook/anchors.ts): 36 more searches (92),
 * so each comes up in the hourly rotation about every seven hours instead of four, and the daily run
 * reads them all. The daily budget is the plan's own length, never under the 60 it was.
 */
const FB_PLAN_LENGTH = equiparSpecs().reduce((n, spec) => n + fbSearchesFor(spec).length, 0);
const FB_BUDGET = {
  daily: Number(process.env.EQUIPAR_FB_MAX_QUERIES || Math.max(60, FB_PLAN_LENGTH)),
  fast: Number(process.env.EQUIPAR_FB_FAST_QUERIES || 13),
};
/**
 * How deep the daily run scrolls each Marketplace search. Measured 2026-10-14 on ten of the plan's
 * searches, 30 scrolls instead of 8: none had ended, the cards past the eighth scroll were still
 * 30–95 % accepted (heladera 91 %, ropero 83 %, smart tv 26 %), and they held 594 accepted adverts
 * the directory was not showing (seen in the last 4 days) — heladera 121, ropero 129, colchón 72.
 * At ~80 s a search that does not end, the whole plan needs about 50 minutes. On 2026-10-15, the first
 * day, it took the 60 and stopped at the 53rd of 55 searches (13.797 adverts, 4.719 the day before):
 * 75 minutes. 100 since 2026-12-19, for the 36 interior lists: a small town within its radius ends
 * in its first pages (the lawn mowers' 24 took ~35 s each that day).
 */
const FB_DEPTH = { maxScrolls: 30, minutes: 100 } as const;

async function main(): Promise<void> {
  // The app's own env calls this MONGO_URI; the root bridge insists on APP_MONGO_URI so a job can
  // never write the backend database by accident. Map it explicitly, exactly like sync_chairs.
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  if (!appDbConfigured()) {
    console.error("[equipar] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong DB");
    process.exit(1);
  }

  // Hourly price refresh vs the full daily run. Fast mode leaves the Fenicio stores alone: they are
  // read one product page at a time, which is fine once a day and abusive every hour.
  const fast = process.argv.includes("--fast") || process.env.EQUIPAR_FAST === "1";

  const startedAt = Date.now();
  const specs = equiparSpecs();
  const stores = retailStores(EQUIPAR_STORE_KEYS);

  const [harvest, usdUyu, previous, storedCount, storeSnapshot] = await Promise.all([
    harvestRetail({
      stores,
      specs,
      fast,
      maxMlScans: fast ? Math.round(ML_BUDGET / 2) : ML_BUDGET,
      maxFbQueries: fast ? FB_BUDGET.fast : FB_BUDGET.daily,
      fbRotation: fast ? new Date().getUTCHours() : 0,
      fbDepth: fast ? undefined : FB_DEPTH,
      maxStoreQueries: fast ? EQUIPAR_STORE_QUERIES.fast : EQUIPAR_STORE_QUERIES.daily,
    }),
    fetchUsdUyuRate(),
    loadPreviousItems(),
    countStoredItems(),
    // Only the hourly run reads it. A snapshot that cannot be read leaves the hourly run exactly as
    // it was before the snapshot existed; it never fails the run.
    fast
      ? loadStoreSnapshot().catch((error) => {
          console.error("[equipar] no se pudo leer la foto de tiendas de la diaria", error);
          return null;
        })
      : Promise.resolve(null),
  ]);

  for (const run of harvest.runs) {
    console.log(`[equipar] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(16)} ${run.listings} avisos :: ${run.note}`);
  }

  if (!usdUyu) {
    console.error("[equipar] no USD reference rate — refusing to publish prices that cannot be compared");
    process.exit(1);
  }

  // A Marketplace advert Facebook marks sold, reserved or paused (classes/fbphotos/unavailable.ts)
  // leaves before anything is built, so the bands, the directory and pricewatch see the same set.
  // Read after the harvest, which takes up to 75 minutes: the freshest verdict.
  const unavailable = await loadFacebookUnavailable();
  const available = dropUnavailableFacebook(harvest.listings, unavailable);
  if (available.dropped) console.log(`[equipar] facebook no disponibles fuera: ${available.dropped}`);

  // Backstop for the NEXT store whose declared unit or currency lies (TYT's lying currency is read
  // off its rendered price in the adapter — see classes/retail/unitGuard.ts for the story).
  const guarded = applyUnitGuard(available.kept, usdUyu);
  for (const drop of guarded.dropped) {
    console.log(
      `[equipar] unidad: ${drop.sellerKey} en ${drop.spec} mediana $${drop.storeMedianUyu} contra $${drop.mlMedianUyu} de ML — descartada`
    );
    const run = harvest.runs.find((candidate) => candidate.key === drop.sellerKey);
    if (run) run.note += `, descartada en ${drop.spec} por unidad`;
  }

  // Marketplace says UYU unless the seller picks otherwise: a title that says dollars is dollars, and a
  // price that only makes sense in dollars is read as dollars, marked as deduced, and kept out of every
  // band (classes/retail/fbCurrency.ts).
  const fbCurrency = applyFacebookCurrency(guarded.listings, usdUyu);
  if (fbCurrency.said || fbCurrency.inferred)
    console.log(
      `[equipar] moneda de Marketplace: ${fbCurrency.said} en dólares por el título, ${fbCurrency.inferred} por el monto (deducidos, fuera de las bandas)`
    );

  // The hourly run skips the Fenicio stores and searches 24 terms instead of 80, and each item is
  // replaced whole on save — so it completes the store side with the daily run's snapshot (fresh
  // listings win, rows older than 36 h are ignored, MercadoLibre and Marketplace never come from it).
  // The snapshot rows already passed the unit guard against the daily run's larger ML sample.
  let listings = fbCurrency.listings;
  if (fast && storeSnapshot) {
    const merged = mergeStoreSnapshot(listings, storeSnapshot.listings, Date.now());
    console.log(
      `[equipar] foto de tiendas del ${storeSnapshot.generatedAt}: ${merged.fromSnapshot} avisos sumados, ${merged.stale} vencidos`
    );
    listings = merged.listings;
  } else if (fast) {
    console.log("[equipar] sin foto de tiendas de la diaria: se publica sólo lo leído en esta corrida");
  }

  // One hour's Marketplace slice is too thin for a used band: the rest comes from the directory
  // (classes/equipar/usedMarket.ts). Only the catalogue sees these rows.
  const market = await withStoredUsed(
    "equipar",
    loadEquiparUsed,
    listings.filter((listing) => !currencyInferred(listing)),
    harvest.listings
  );
  const items = buildEquiparCatalog({ listings: market, usdUyu });
  // The new side only: the used one is completed with stored adverts, so it would hide an outage.
  const priced = items.filter((item) => item.newBand);

  // A run that priced almost nothing is an outage, not a market. Publishing it would blank a page
  // that was correct yesterday.
  if (!priced.length || (storedCount > 0 && priced.length < storedCount * 0.4)) {
    console.error(
      `[equipar] sólo ${priced.length} ítems con precio contra ${storedCount} guardados — se conserva el catálogo anterior`
    );
    process.exit(1);
  }

  const baskets = buildBaskets(items, usdUyu);
  const today = new Date().toISOString().slice(0, 10);
  const stored = withHistory(items, previous, today);

  const meta: EquiparMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: listings.length,
    items: items.length,
    runs: harvest.runs,
    baskets,
    uncovered: uncoveredCategories(items),
  };

  await saveEquiparCatalog(stored, meta);

  await recordTitleContacts(guarded.listings, "equipar");
  await recordStoreDescriptions(guarded.listings, "equipar");

  // The directory behind /equipar-casa-uruguay/productos: one row per listing the band kept, over
  // the SAME merged `listings` the catalogue was built from — a snapshot row keeps the day it was
  // really observed (its own `observedAt`), so the hourly run never fakes a sighting of a store
  // listing it did not read. Own try/catch: a failure here never costs the catalogue just saved.
  try {
    const built = buildEquiparListings({ listings, usdUyu });
    // La ficha técnica de heladeras, lavarropas, televisores y aires viaja en cada reescritura (la
    // misma función que usa sync_equipar_specs.ts); si las fichas no se pueden leer, las filas se
    // guardan sin `ficha` en el $set y sin la marca vacía de las de ML: lo guardado sigue ahí.
    let rows = built.rows;
    try {
      const fichas = await loadEquiparFichas(
        rows.filter((row) => isEquiparFichaCategory(row.category)).map((row) => row.listingId)
      );
      rows = rows.map((row) => enrichEquiparRow(row, fichas.get(row.listingId)));
    } catch (error) {
      console.error("[equipar] no se pudieron leer las fichas técnicas; las filas se guardan sin ellas", error);
      rows = rows.map((row) => withoutEmptyBrand(withTitleBrand(row)));
    }
    // La marca de precio simbólico o dudoso se decide contra el directorio entero: una corrida corta no
    // tiene muestra para verla y desmarcaba lo que la diaria había marcado (classes/equipar/priceFlags.ts).
    let reflagged = 0;
    try {
      const settled = await settleEquiparPriceFlags(rows, today);
      rows = settled.rows;
      reflagged = settled.changed;
    } catch (error) {
      console.error("[equipar] no se pudo revisar la marca de precio contra lo guardado", error);
    }
    const saved = await saveEquiparListings(rows, today);
    console.log(
      `[equipar] avisos: ${saved.written} escritos, ${saved.pruned} podados, ${built.rejected} rechazados por la banda, ${rows.filter((row) => row.suspect).length} con precio dudoso, ${reflagged} guardados con la marca corregida`
    );
    // Saving unmarked the rows kept; the ones dropped get their verdict back, so a mark the photo
    // job failed to write (or wrote out of order) is repaired by this run (fbphotos/unavailable.ts).
    const remarked = await markDroppedFacebookRows("equiparlistings", available.droppedIds, unavailable);
    if (remarked) console.log(`[equipar] facebook no disponibles marcadas: ${remarked}`);
  } catch (error) {
    console.error("[equipar] no se pudo guardar el directorio de avisos", error);
  }

  // Lo guardado que esta corrida no volvió a leer: la misma regla de moneda, aplicada en el lugar
  // (classes/retail/fbCurrency.ts). Try propio: no puede costar el directorio recién escrito.
  try {
    const repaired = await repairEquiparListingsCurrency(facebookCurrencyReference(guarded.listings, usdUyu), usdUyu, today);
    if (repaired) console.log(`[equipar] moneda de Marketplace: ${repaired} avisos guardados pasados a dólares`);
  } catch (error) {
    console.error("[equipar] no se pudo revisar la moneda de los avisos guardados", error);
  }

  // Y el teléfono que un vendedor dejó en un título guardado antes del limpiador
  // (classes/retail/fbTitleStore.ts): la corrida sólo reescribe los avisos que vuelve a leer.
  try {
    const cleaned = await repairEquiparListingsTitles(today);
    if (cleaned) console.log(`[equipar] títulos guardados sin contacto: ${cleaned}`);
  } catch (error) {
    console.error("[equipar] no se pudieron limpiar los títulos guardados", error);
  }

  // Una página por producto y marca, armada con lo que el directorio muestra hoy
  // (classes/equipar/brandPages.ts, docs/app/PAGINAS_DE_DATOS.md). Sólo escribe las que cambiaron.
  try {
    const pages = await publishBrandPages(today);
    console.log(
      pages.refused
        ? `[equipar] páginas por marca sin tocar: ${pages.refused}`
        : `[equipar] páginas por marca: ${pages.live} publicadas, ${pages.write.length} escritas, ${pages.retire.length} retiradas, ${pages.branded} avisos con marca nueva`
    );
  } catch (error) {
    console.error("[equipar] no se pudieron armar las páginas por marca", error);
  }

  // Own try/catch: a failure recording history must never cost the catalogue that was just saved.
  // Recorded over `guarded.listings` (pre-merge, unit-guarded) rather than the possibly
  // snapshot-merged `listings` — a fast run's snapshot rows were not observed THIS run, and giving
  // them today's date would fake a price point that was never actually seen today.
  try {
    const pw = await recordPricewatch(guarded.listings, "equipar");
    console.log(`[equipar] pricewatch ${pw.written} ofertas, ${pw.pruned} vencidas borradas`);
  } catch (error) {
    console.error("[equipar] no se pudo registrar el historial de precios", error);
  }

  // Only the daily run writes the store snapshot, and only after it published: a thin run already
  // exited above, so it can never overwrite a good snapshot either. Own try/catch, like pricewatch:
  // the catalogue is already saved, and a failed snapshot write only costs the hourly runs their
  // store side until tomorrow — it must not turn a published run into exit 1.
  if (!fast) {
    const storeListings = guarded.listings.filter((listing) => listing.source === "store");
    try {
      const snapshot = await saveStoreSnapshot(storeListings, meta.generatedAt);
      console.log(
        `[equipar] foto de tiendas: ${storeListings.length} avisos, ${(snapshot.bytes / 1024 / 1024).toFixed(2)} MB` +
          (snapshot.saved ? "" : " — supera el tope, se conserva la anterior")
      );
    } catch (error) {
      console.error("[equipar] no se pudo guardar la foto de tiendas; la horaria usa la anterior", error);
    }
  }

  for (const basket of baskets) {
    console.log(
      `[equipar] canasta ${basket.label.padEnd(9)} $${basket.totalUyu.toLocaleString("es-UY")}` +
        (basket.complete ? " (completa)" : ` (parcial, faltan ${basket.missing.length}: ${basket.missing.map((row) => row.label).join(", ")})`)
    );
  }
  console.log(
    `[equipar] ${items.length} ítems de ${EQUIPAR_CATEGORIES.length} categorías, ${listings.length} avisos, ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );
  process.exit(0);
}

main().catch((error) => {
  console.error("[equipar] fallo", error);
  process.exit(1);
});
