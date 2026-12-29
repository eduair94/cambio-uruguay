// Daily harvest for the technology directories: /consolas-uruguay, /tablets-uruguay, /monitores-uruguay,
// /smartwatches-uruguay, /lectores-de-libros-uruguay, /proyectores-uruguay and /cuatriciclos-uruguay, from Mercado Libre, Facebook
// Marketplace, the phone and electronics shops of classes/retail and the PC shops of the computer directory.
//
// Another consumer of the equipar catalog machinery through an injected registry
// (classes/tecnologia/registry.ts): same harvester, same unit guard, same per-item band. What is its own:
// the model each title names, what it says of the device, and a price floor per platform
// (classes/tecnologia/build.ts).
//
// A source that fails degrades the run instead of failing it, and a run that published almost nothing never
// overwrites directories that were right yesterday.
//
// `--dry-run` never connects; `--json=<file>` writes `{ meta, items }` for a dev preview; `--no-facebook`.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { writeFileSync } from "node:fs";
import { recordTitleContacts } from "./classes/advertcontacts/harvest";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { PART_STORES } from "./classes/computadoras/sources/stores";
import { specsFor } from "./classes/equipar/classify";
import { buildEquiparListings } from "./classes/equipar/listings";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";
import { recordPricewatch } from "./classes/pricewatch/record";
import { applyFacebookCurrency } from "./classes/retail/fbCurrency";
import { harvestRetail } from "./classes/retail/harvest";
import { fbSearchesFor } from "./classes/retail/sources/facebook";
import { retailStores } from "./classes/retail/stores";
import { applyUnitGuard } from "./classes/retail/unitGuard";
import { countsOf, enrichTecnologiaRow, summaryOf, withoutQuadGuesses } from "./classes/tecnologia/build";
import { TECNOLOGIA_CATEGORIES, TECNOLOGIA_STORE_KEYS } from "./classes/tecnologia/registry";
import {
  countFreshTecnologia,
  repairTecnologiaTitles,
  repairTecnologiaMonitorModes,
  saveTecnologiaListings,
  saveTecnologiaMeta,
  TECNOLOGIA_FRESH_DAYS,
} from "./classes/tecnologia/store";
import type { TecnologiaListingRow, TecnologiaMeta } from "./classes/tecnologia/types";

/** The job starts at :09 and the hourly chair job takes the Mercado Libre bridge at :23. */
const ML_CLOCK_MS = 12 * 60_000;
const FB_MAX_QUERIES = TECNOLOGIA_CATEGORIES.reduce((n, category) => n + fbSearchesFor(specsFor([category])[0]).length, 0);
const FB_DEPTH = { maxScrolls: 30, minutes: 60 } as const;
/** Every wording of every category: a cap in registry order would leave the last ones without shops. */
const STORE_MAX_QUERIES = TECNOLOGIA_CATEGORIES.reduce((n, category) => n + (category.storeQueries?.length ?? 0), 0);
/** A run that published fewer than this fraction of what is fresh in the directories is an outage. */
const THIN_RUN_FLOOR = 0.4;

/** Digital World is in both lists. */
const STORES = [
  ...retailStores(TECNOLOGIA_STORE_KEYS),
  ...PART_STORES.filter((store) => store.enabled && store.key !== "digitalworld-pc"),
];

const argValue = (name: string): string | null => {
  const hit = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : null;
};

export async function main(): Promise<void> {
  if (!process.env.APP_MONGO_URI && process.env.MONGO_URI) process.env.APP_MONGO_URI = process.env.MONGO_URI;
  const dryRun = process.argv.includes("--dry-run");
  const jsonOut = argValue("--json");
  const noFacebook = process.argv.includes("--no-facebook");

  if (!dryRun && !appDbConfigured()) {
    throw new Error("[tecnologia] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong database");
  }
  if (dryRun) console.log("[tecnologia] --dry-run: no se toca ninguna base");

  const startedAt = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const specs = specsFor(TECNOLOGIA_CATEGORIES).map((spec) => (noFacebook ? { ...spec, fbQueries: [] } : spec));

  const [harvest, usdUyu, freshCount] = await Promise.all([
    harvestRetail({
      stores: STORES,
      specs,
      fast: false,
      maxFbQueries: FB_MAX_QUERIES,
      fbRotation: 0,
      fbDepth: FB_DEPTH,
      maxStoreQueries: STORE_MAX_QUERIES,
      mlDeadlineAt: startedAt + ML_CLOCK_MS,
    }),
    fetchUsdUyuRate(),
    dryRun ? Promise.resolve(0) : countFreshTecnologia(today),
  ]);

  for (const run of harvest.runs) {
    console.log(`[tecnologia] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(20)} ${run.listings} avisos :: ${run.note}`);
  }
  if (!usdUyu) throw new Error("[tecnologia] no USD reference rate — refusing to publish prices that cannot be compared");

  // A Marketplace advert Facebook marks sold, reserved or paused (classes/fbphotos/unavailable.ts)
  // leaves before anything is built, so the bands, the summary and pricewatch see the same set.
  const unavailable = dryRun ? new Map() : await loadFacebookUnavailable();
  const available = dropUnavailableFacebook(harvest.listings, unavailable);
  if (available.dropped) console.log(`[tecnologia] facebook no disponibles fuera: ${available.dropped}`);

  const guarded = applyUnitGuard(available.kept, usdUyu);
  for (const drop of guarded.dropped) {
    console.log(
      `[tecnologia] unidad: ${drop.sellerKey} en ${drop.spec} mediana $${drop.storeMedianUyu} contra $${drop.mlMedianUyu} de ML — descartada`
    );
  }
  // Marketplace says UYU unless the seller picks otherwise: «PS5» at «$U 450» is 450 dollars.
  const { listings, said, inferred } = applyFacebookCurrency(guarded.listings, usdUyu);
  if (said || inferred) console.log(`[tecnologia] moneda de Marketplace: ${said} en dólares por el título, ${inferred} por el monto`);

  const built = buildEquiparListings({ listings: withoutQuadGuesses(listings), usdUyu, registry: TECNOLOGIA_CATEGORIES });
  const rows = built.rows
    .map((row) => enrichTecnologiaRow(row, usdUyu))
    .filter((row): row is TecnologiaListingRow => Boolean(row));
  const published = rows.filter((row) => !row.suspect);

  const meta: TecnologiaMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: published.length,
    counts: countsOf(rows),
    runs: harvest.runs,
    summary: summaryOf(rows),
    freshDays: TECNOLOGIA_FRESH_DAYS,
  };

  console.log(
    `[tecnologia] ${published.length} avisos publicables ${JSON.stringify(meta.counts)} (${built.rejected} rechazados por la banda, ${built.rows.length - rows.length} bajo el piso de precio, ${built.suspect} sospechosos) de ${listings.length} leídos, ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  if (jsonOut) {
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows }, null, 1));
    console.log(`[tecnologia] escrito ${jsonOut}`);
  }
  if (dryRun) return;

  // A first run has nothing fresh stored, so it can never trip this.
  if (freshCount > 0 && published.length < freshCount * THIN_RUN_FLOOR) {
    throw new Error(`[tecnologia] sólo ${published.length} avisos contra ${freshCount} vigentes — se conservan los directorios anteriores`);
  }

  await recordTitleContacts(listings, "tecnologia");
  const saved = await saveTecnologiaListings(rows, today);
  console.log(`[tecnologia] avisos: ${saved.written} escritos, ${saved.pruned} podados`);
  // Saving unmarked the rows kept; the ones dropped get their verdict back (fbphotos/unavailable.ts).
  const remarked = await markDroppedFacebookRows("tecnologialistings", available.droppedIds, unavailable);
  if (remarked) console.log(`[tecnologia] facebook no disponibles marcadas: ${remarked}`);
  await saveTecnologiaMeta(meta);
  // Reparse legacy monitor rows that have not yet been seen again, without changing freshness.
  const repairedModes = await repairTecnologiaMonitorModes();
  if (repairedModes) console.log(`[tecnologia] modos de monitores corregidos: ${repairedModes}`);

  // Neither may cost the directories just saved.
  try {
    const cleaned = await repairTecnologiaTitles(today);
    if (cleaned) console.log(`[tecnologia] títulos guardados sin contacto: ${cleaned}`);
  } catch (error) {
    console.error("[tecnologia] no se pudieron limpiar los títulos guardados", error);
  }
  try {
    const pw = await recordPricewatch(listings, "tecnologia");
    console.log(`[tecnologia] pricewatch ${pw.written} ofertas, ${pw.pruned} vencidas borradas`);
  } catch (error) {
    console.error("[tecnologia] no se pudo registrar el historial de precios", error);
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
      console.error("[tecnologia] fallo", error);
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(1);
    });
}
