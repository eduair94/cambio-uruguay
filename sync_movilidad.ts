// Daily monopatín/bicicleta-eléctrica harvest for the movilidad directory.
//
// Reuses the equipar catalog machinery end to end via an injected registry (see
// `BuildCatalogInput.registry` in `classes/equipar/catalog.ts` and `classes/movilidad/registry.ts`):
// the same shared retail harvester, the same unit guard, the same bands/regimes, the same
// store-snapshot mechanics for the hourly refresh. Only the registry (two categories, not
// thirty-eight), the store list, the harvest budgets and where things are stored differ.
//
// Same two properties equipar's job protects, and for the same reason: a source that fails degrades
// the run rather than failing it, and a run that priced almost nothing never overwrites a catalogue
// that was correct yesterday.
//
// Unlike sync_equipar.ts, this file does not call `process.exit` from inside `main()`: every refusal
// is a thrown Error, `main()` is exported, and the actual process only runs (and only ever exits
// once, with the APP DB connection closed) behind `require.main === module` — so a test can import
// `main` and call it directly, against mocked collaborators, without spawning a real process or
// touching a real database.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { buildEquiparCatalog, uncoveredCategories } from "./classes/equipar/catalog";
import { buildEquiparListings } from "./classes/equipar/listings";
import { specsFor } from "./classes/equipar/classify";
import { lastGoodIsRecent } from "./classes/resilience";
import { mergeStoreSnapshot } from "./classes/equipar/storeSnapshot";
import { withStoredUsed } from "./classes/equipar/usedMarket";
import { MOVILIDAD_CATEGORIES, MOVILIDAD_STORE_KEYS } from "./classes/movilidad/registry";
import {
  countStoredItems,
  loadMovilidadUsed,
  loadPreviousItems,
  loadPublishedAt,
  loadStoreSnapshot,
  saveMovilidadCatalog,
  saveMovilidadListings,
  settleMovilidadPriceFlags,
  repairMovilidadListingsCurrency,
  repairMovilidadListingsTitles,
  loadFichaByListingId,
  saveStoreSnapshot,
  withHistory,
  type PreviousItem,
} from "./classes/movilidad/store";
import type { MovilidadMeta } from "./classes/movilidad/types";
import { enrichMovilidadRow } from "./classes/movilidad/specs/enrich";
import { isSpecCategory } from "./classes/movilidad/specs/profiles";
import { recordTitleContacts } from "./classes/advertcontacts/harvest";
import { recordStoreDescriptions } from "./classes/advertdescriptions/store";
import { recordPricewatch } from "./classes/pricewatch/record";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";
import { harvestRetail } from "./classes/retail/harvest";
import { fbSearchesFor } from "./classes/retail/sources/facebook";
import { retailStores } from "./classes/retail/stores";
import { applyUnitGuard } from "./classes/retail/unitGuard";
import { applyFacebookCurrency, currencyInferred, facebookCurrencyReference } from "./classes/retail/fbCurrency";

/**
 * How much of the shared retail harvester one run may spend.
 *
 * Equipar's budgets (classes/equipar/budget.ts, ~70/26/80) are sized for thirty-eight categories
 * across sixteen storefronts. This registry has two categories and five storefronts — the equivalent
 * of one or two equipar categories' worth of search terms — so the same generosity would just spend
 * more of the shared MercadoLibre/Facebook bridge's budget for no extra coverage. Fixed in code, like
 * equipar's: `scripts/deploy-backend.sh` only recreates a registered app when its cron changes, so a
 * pm2 env var added later would silently never reach the VPS.
 */
const ML_MAX_SCANS = { fast: 6, daily: 16 } as const;
// Four Marketplace searches since 2026-10-11 (a synonym per category), since 2026-10-14 each
// category's first wording in two price bands (`fbPriceBands`), and since 2026-12-19 that wording from
// each of the interior's department capitals (`fbAnchors`, classes/facebook/anchors.ts): 32 lists. The
// daily run reads them all, the hourly two of them, a different pair each hour (`fbRotation`).
const FB_MAX_QUERIES = {
  fast: 2,
  daily: specsFor(MOVILIDAD_CATEGORIES).reduce((n, spec) => n + fbSearchesFor(spec).length, 0),
} as const;
/**
 * How deep the daily run scrolls each of them. Measured 2026-10-14: at the old 8 scrolls the four
 * searches found 12 accepted adverts the directory was not already showing; at 30, 310 — none of the
 * four had ended and a third of their cards stayed accepted to the last page. The two price bands
 * added 215 more (monopatín over $ 15.000 alone 85). Eight lists at ~80 s, and since 2026-12-19 the
 * 24 interior lists, which end in their first pages (~35 s each, measured on the lawn mowers).
 */
const FB_DEPTH = { maxScrolls: 30, minutes: 35 } as const;
const STORE_MAX_QUERIES = { fast: 6, daily: 16 } as const;

/** A run that priced fewer than this fraction of what was stored is an outage, not a market. */
const THIN_RUN_FLOOR = 0.4;

/** The sources did not answer and the stored catalogue was kept: nothing was lost but this run. */
export class MissedRunError extends Error {}

/** Hourly runs missed in a row before it is an incident: until then the page shows what it had. */
const HOURLY_LAST_GOOD_MS = 6 * 3_600_000;

export function missedRunIsTolerable(
  error: unknown,
  { fast, lastGoodAt, now = new Date() }: { fast: boolean; lastGoodAt: string | null; now?: Date }
): boolean {
  return fast && error instanceof MissedRunError && lastGoodIsRecent(lastGoodAt, HOURLY_LAST_GOOD_MS, now);
}

export async function main(): Promise<void> {
  // The app's own env calls this MONGO_URI; the root bridge insists on APP_MONGO_URI so a job can
  // never write the backend database by accident. Map it explicitly, exactly like sync_equipar —
  // except guarded against Node's `process.env.X = undefined` quirk: assigning `undefined` coerces
  // to the STRING "undefined" (env vars are always strings), which would make `appDbConfigured()`
  // return true even with neither variable set. Only assign when there is a real value to fall back to.
  if (!process.env.APP_MONGO_URI && process.env.MONGO_URI) {
    process.env.APP_MONGO_URI = process.env.MONGO_URI;
  }

  const dryRun = process.argv.includes("--dry-run");
  const fast = process.argv.includes("--fast");

  if (!dryRun && !appDbConfigured()) {
    throw new Error("[movilidad] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong database");
  }
  if (dryRun) {
    // Never connects, whether or not APP_MONGO_URI happens to be set — every store.ts call below is
    // skipped outright rather than pointed at a database and told not to write.
    console.log(
      `[movilidad] --dry-run: no se toca ninguna base (APP_MONGO_URI ${appDbConfigured() ? "está configurada, pero" : "no está configurada;"} no se conecta)`
    );
  }

  const startedAt = Date.now();
  const specs = specsFor(MOVILIDAD_CATEGORIES);
  const stores = retailStores(MOVILIDAD_STORE_KEYS);

  const [harvest, usdUyu, previous, storedCount, storeSnapshot] = await Promise.all([
    harvestRetail({
      stores,
      specs,
      fast,
      maxMlScans: fast ? ML_MAX_SCANS.fast : ML_MAX_SCANS.daily,
      maxFbQueries: fast ? FB_MAX_QUERIES.fast : FB_MAX_QUERIES.daily,
      fbRotation: fast ? new Date().getUTCHours() : 0,
      fbDepth: fast ? undefined : FB_DEPTH,
      maxStoreQueries: fast ? STORE_MAX_QUERIES.fast : STORE_MAX_QUERIES.daily,
    }),
    fetchUsdUyuRate(),
    dryRun ? Promise.resolve(new Map<string, PreviousItem>()) : loadPreviousItems(),
    dryRun ? Promise.resolve(0) : countStoredItems(),
    // Only the hourly run reads it, and never in a dry run. A snapshot that cannot be read leaves the
    // hourly run exactly as it was before the snapshot existed; it never fails the run.
    !dryRun && fast
      ? loadStoreSnapshot().catch((error) => {
          console.error("[movilidad] no se pudo leer la foto de tiendas de la diaria", error);
          return null;
        })
      : Promise.resolve(null),
  ]);

  for (const run of harvest.runs) {
    console.log(`[movilidad] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(14)} ${run.listings} avisos :: ${run.note}`);
  }

  if (!usdUyu) {
    throw new MissedRunError("[movilidad] no USD reference rate — refusing to publish prices that cannot be compared");
  }

  // A Marketplace advert Facebook marks sold, reserved or paused (classes/fbphotos/unavailable.ts)
  // leaves before anything is built, so the bands, the directory and pricewatch see the same set.
  const unavailable = dryRun ? new Map() : await loadFacebookUnavailable();
  const available = dropUnavailableFacebook(harvest.listings, unavailable);
  if (available.dropped) console.log(`[movilidad] facebook no disponibles fuera: ${available.dropped}`);

  // Backstop for a store whose declared unit or currency lies. See classes/retail/unitGuard.ts.
  const guarded = applyUnitGuard(available.kept, usdUyu);
  for (const drop of guarded.dropped) {
    console.log(
      `[movilidad] unidad: ${drop.sellerKey} en ${drop.spec} mediana $${drop.storeMedianUyu} contra $${drop.mlMedianUyu} de ML — descartada`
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
      `[movilidad] moneda de Marketplace: ${fbCurrency.said} en dólares por el título, ${fbCurrency.inferred} por el monto (deducidos, fuera de las bandas)`
    );

  // Same merge as equipar's hourly run: fresh listings always win, a snapshot row older than 36 h is
  // ignored, and MercadoLibre/Marketplace never come from the snapshot.
  let listings = fbCurrency.listings;
  if (fast && storeSnapshot) {
    const merged = mergeStoreSnapshot(listings, storeSnapshot.listings, Date.now());
    console.log(
      `[movilidad] foto de tiendas del ${storeSnapshot.generatedAt}: ${merged.fromSnapshot} avisos sumados, ${merged.stale} vencidos`
    );
    listings = merged.listings;
  } else if (fast && !dryRun) {
    console.log("[movilidad] sin foto de tiendas de la diaria: se publica sólo lo leído en esta corrida");
  }

  // One hour's Marketplace slice is too thin for a used band: the rest comes from the directory
  // (classes/equipar/usedMarket.ts). Only the catalogue sees these rows, and a dry run reads no base.
  const forBands = listings.filter((listing) => !currencyInferred(listing));
  const market = dryRun ? forBands : await withStoredUsed("movilidad", loadMovilidadUsed, forBands, harvest.listings);
  const items = buildEquiparCatalog({ listings: market, usdUyu, registry: MOVILIDAD_CATEGORIES });
  // The new side only: the used one is completed with stored adverts, so it would hide an outage.
  const priced = items.filter((item) => item.newBand);

  // A run that priced almost nothing against a real stored catalogue is an outage, not a market —
  // publishing it would blank a page that was correct yesterday. A first run has nothing stored yet,
  // so it can never trip this: `storedCount` is 0 and the guard requires it to be positive.
  if (storedCount > 0 && priced.length < storedCount * THIN_RUN_FLOOR) {
    throw new MissedRunError(
      `[movilidad] sólo ${priced.length} ítems con precio contra ${storedCount} guardados — se conserva el catálogo anterior`
    );
  }

  console.log(
    `[movilidad] ${items.length} ítems (${priced.length} con precio) de ${MOVILIDAD_CATEGORIES.length} categorías, ${listings.length} avisos, ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  if (dryRun) {
    console.log("[movilidad] --dry-run: no se escribe nada");
    return;
  }

  const today = new Date().toISOString().slice(0, 10);
  const stored = withHistory(items, previous, today);

  const meta: MovilidadMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: listings.length,
    items: items.length,
    runs: harvest.runs,
    uncovered: uncoveredCategories(items, MOVILIDAD_CATEGORIES),
  };

  await saveMovilidadCatalog(stored, meta);

  await recordTitleContacts(guarded.listings, "movilidad");
  await recordStoreDescriptions(guarded.listings, "movilidad");

  // Una fila por aviso para el directorio con filtros de las dos páginas. Mismo `registry` que el
  // catálogo, así que una fila guardada acá es una fila que la banda contó allá. Try/catch propio:
  // un fallo escribiendo el directorio nunca puede costar el catálogo recién guardado, y las dos
  // corridas (diaria y horaria) lo escriben — cada aviso con el `observedAt` que realmente tiene.
  try {
    const built = buildEquiparListings({ listings, usdUyu, registry: MOVILIDAD_CATEGORIES });
    // La ficha técnica y la marca que dejó currency-movilidad-specs viajan en cada reescritura; si la
    // colección de fichas no se puede leer, las filas se guardan como vinieron (sin `specs` ni
    // `uyuPerKm` en el $set, así que lo que ya estaba guardado sigue ahí).
    let rows = built.rows;
    try {
      const fichas = await loadFichaByListingId(
        rows.filter((row) => isSpecCategory(row.category)).map((row) => row.listingId)
      );
      rows = rows.map((row) => enrichMovilidadRow(row, fichas.get(row.listingId)));
    } catch (error) {
      console.error("[movilidad] no se pudieron leer las fichas técnicas; las filas se guardan sin ellas", error);
    }
    // La marca de precio simbólico o dudoso se decide contra el directorio entero: una corrida corta no
    // tiene muestra para verla y desmarcaba lo que la diaria había marcado (classes/equipar/priceFlags.ts).
    let reflagged = 0;
    try {
      const settled = await settleMovilidadPriceFlags(rows, today);
      rows = settled.rows;
      reflagged = settled.changed;
    } catch (error) {
      console.error("[movilidad] no se pudo revisar la marca de precio contra lo guardado", error);
    }
    const saved = await saveMovilidadListings(rows, today);
    console.log(
      `[movilidad] avisos: ${saved.written} escritos, ${saved.pruned} podados, ${built.rejected} rechazados por la banda, ${rows.filter((row) => row.suspect).length} con precio dudoso, ${reflagged} guardados con la marca corregida`
    );
    // Saving unmarked the rows kept; the ones dropped get their verdict back, so a mark the photo
    // job failed to write (or wrote out of order) is repaired by this run (fbphotos/unavailable.ts).
    const remarked = await markDroppedFacebookRows("movilidadlistings", available.droppedIds, unavailable);
    if (remarked) console.log(`[movilidad] facebook no disponibles marcadas: ${remarked}`);
  } catch (error) {
    console.error("[movilidad] no se pudo guardar el directorio de avisos", error);
  }

  // Lo guardado que esta corrida no volvió a leer: la misma regla de moneda, aplicada en el lugar
  // (classes/retail/fbCurrency.ts). Try propio: no puede costar el directorio recién escrito.
  try {
    const repaired = await repairMovilidadListingsCurrency(facebookCurrencyReference(guarded.listings, usdUyu), usdUyu, today);
    if (repaired) console.log(`[movilidad] moneda de Marketplace: ${repaired} avisos guardados pasados a dólares`);
  } catch (error) {
    console.error("[movilidad] no se pudo revisar la moneda de los avisos guardados", error);
  }

  // Y el teléfono que un vendedor dejó en un título guardado antes del limpiador
  // (classes/retail/fbTitleStore.ts): la corrida sólo reescribe los avisos que vuelve a leer.
  try {
    const cleaned = await repairMovilidadListingsTitles(today);
    if (cleaned) console.log(`[movilidad] títulos guardados sin contacto: ${cleaned}`);
  } catch (error) {
    console.error("[movilidad] no se pudieron limpiar los títulos guardados", error);
  }

  // Own try/catch: a failure recording history must never cost the catalogue that was just saved.
  // Recorded over `guarded.listings` (pre-merge, unit-guarded), not the possibly snapshot-merged
  // `listings` — a fast run's snapshot rows were not observed THIS run, and giving them today's date
  // would fake a price point that was never actually seen today.
  try {
    const pw = await recordPricewatch(guarded.listings, "movilidad");
    console.log(`[movilidad] pricewatch ${pw.written} ofertas, ${pw.pruned} vencidas borradas`);
  } catch (error) {
    console.error("[movilidad] no se pudo registrar el historial de precios", error);
  }

  // Only the daily run writes the store snapshot, and only after a successful publish (a thin run
  // already threw above). Own try/catch, like pricewatch: the catalogue is already saved, and a
  // failed snapshot write only costs the hourly run its store side until tomorrow.
  if (!fast) {
    const storeListings = guarded.listings.filter((listing) => listing.source === "store");
    try {
      const snapshot = await saveStoreSnapshot(storeListings, meta.generatedAt);
      console.log(
        `[movilidad] foto de tiendas: ${storeListings.length} avisos, ${(snapshot.bytes / 1024 / 1024).toFixed(2)} MB` +
          (snapshot.saved ? "" : " — supera el tope, se conserva la anterior")
      );
    } catch (error) {
      console.error("[movilidad] no se pudo guardar la foto de tiendas; la horaria usa la anterior", error);
    }
  }
}

if (require.main === module) {
  const dryRun = process.argv.includes("--dry-run");
  main()
    .then(async () => {
      // Never opened a connection during a dry run (every store.ts call above was skipped), so never
      // try to close one either — appConnection() would create one just to close it.
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(0);
    })
    .catch(async (error) => {
      const fast = process.argv.includes("--fast");
      const lastGoodAt =
        fast && !dryRun && error instanceof MissedRunError ? await loadPublishedAt().catch(() => null) : null;
      if (missedRunIsTolerable(error, { fast, lastGoodAt })) {
        console.warn(`[movilidad] corrida perdida, última publicación ${lastGoodAt}: ${error.message}`);
        await appConnection().close().catch(() => undefined);
        process.exit(0);
      }
      console.error("[movilidad] fallo", error);
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(1);
    });
}
