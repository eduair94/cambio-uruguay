// Daily harvest for /paneles-solares-uruguay/equipos: solar panels, inverters, batteries, kits and
// installed systems, from MercadoLibre and seven Uruguayan shops with a public catalogue.
//
// The fifth consumer of the equipar catalog machinery through an injected registry
// (classes/solar/registry.ts): same shared harvester, same unit guard, same per-item band
// (`buildEquiparListings`), so a row this job publishes is a row the band accepted. What is its own:
// the size read from each title (classes/solar/specs.ts), the price floors that catch a toy kit
// titled "10000 W", and the price per watt or per kWh.
//
// No Facebook here: every category declares `fbQueries: []`, so the harvester never opens it.
//
// Same two properties as cortacésped: a source that fails degrades the run instead of failing it, and
// a run that published almost nothing never overwrites a directory that was right yesterday.
//
// `--dry-run` never connects; `--json=<file>` writes `{ meta, items }` for a dev preview.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { writeFileSync } from "node:fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { recordStoreDescriptions } from "./classes/advertdescriptions/store";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { specsFor } from "./classes/equipar/classify";
import { buildEquiparListings } from "./classes/equipar/listings";
import { recordPricewatch } from "./classes/pricewatch/record";
import { harvestRetail } from "./classes/retail/harvest";
import { retailStores } from "./classes/retail/stores";
import { applyUnitGuard } from "./classes/retail/unitGuard";
import { enrichSolarRow, solarSummaryOf } from "./classes/solar/build";
import { SOLAR_CATEGORIES, SOLAR_STORE_KEYS } from "./classes/solar/registry";
import { countFreshSolarListings, saveSolarListings, saveSolarMeta, SOLAR_FRESH_DAYS } from "./classes/solar/store";
import type { SolarListingRow, SolarMeta } from "./classes/solar/types";

/** Every ML text search and category of the registry: about 25, up to 4 pages each. */
const ML_MAX_SCANS = SOLAR_CATEGORIES.reduce((n, category) => n + category.mlQueries.length + (category.mlCategories?.length ?? 0), 0);
/** One less than a shop's search terms would drop the batteries, the last category. */
const STORE_MAX_QUERIES = SOLAR_CATEGORIES.reduce((n, category) => n + category.storeQueries.length, 0);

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

  if (!dryRun && !appDbConfigured()) {
    throw new Error("[solar] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong database");
  }
  if (dryRun) console.log("[solar] --dry-run: no se toca ninguna base");

  const startedAt = Date.now();
  const today = new Date().toISOString().slice(0, 10);

  const [harvest, usdUyu, freshCount] = await Promise.all([
    harvestRetail({
      stores: retailStores(SOLAR_STORE_KEYS),
      specs: specsFor(SOLAR_CATEGORIES),
      maxMlScans: ML_MAX_SCANS,
      maxStoreQueries: STORE_MAX_QUERIES,
    }),
    fetchUsdUyuRate(),
    dryRun ? Promise.resolve(0) : countFreshSolarListings(today),
  ]);

  for (const run of harvest.runs) {
    console.log(`[solar] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(16)} ${run.listings} avisos :: ${run.note}`);
  }
  if (!usdUyu) {
    throw new Error("[solar] no USD reference rate — refusing to publish prices that cannot be compared");
  }

  // An out-of-stock product still prints a price, but nobody can buy at it.
  const available = harvest.listings.filter((listing) => listing.available);
  const guarded = applyUnitGuard(available, usdUyu);
  for (const drop of guarded.dropped) {
    console.log(
      `[solar] unidad: ${drop.sellerKey} en ${drop.spec} mediana $${drop.storeMedianUyu} contra $${drop.mlMedianUyu} de ML — descartada`
    );
  }

  // The floors run BEFORE the band: a dozen toy kits at US$ 180 in the same bucket as the real ones
  // would drag its p10 down and get themselves accepted.
  const plausible = guarded.listings.filter((listing) => {
    const [row] = buildEquiparListings({ listings: [listing], usdUyu, registry: SOLAR_CATEGORIES }).rows;
    return Boolean(row && enrichSolarRow(row, usdUyu));
  });
  const built = buildEquiparListings({ listings: plausible, usdUyu, registry: SOLAR_CATEGORIES });
  const rows = built.rows
    .map((row) => enrichSolarRow(row, usdUyu))
    .filter((row): row is SolarListingRow => Boolean(row));
  const published = rows.filter((row) => !row.suspect);

  const meta: SolarMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: published.length,
    runs: harvest.runs,
    summary: solarSummaryOf(published),
    freshDays: SOLAR_FRESH_DAYS,
  };

  console.log(
    `[solar] ${published.length} avisos publicables de ${harvest.listings.length} leídos (${harvest.listings.length - available.length} sin stock, ${guarded.listings.length - plausible.length} sin tamaño o bajo el piso, ${built.rejected} rechazados por la banda, ${built.suspect} sospechosos), ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  if (jsonOut) {
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows }, null, 1));
    console.log(`[solar] escrito ${jsonOut}`);
  }
  if (dryRun) return;

  // A first run has nothing fresh stored, so it can never trip this.
  if (freshCount > 0 && published.length < freshCount * THIN_RUN_FLOOR) {
    throw new Error(`[solar] sólo ${published.length} avisos contra ${freshCount} vigentes — se conserva el directorio anterior`);
  }

  await recordStoreDescriptions(plausible, "solar");
  const saved = await saveSolarListings(rows, today);
  console.log(`[solar] avisos: ${saved.written} escritos, ${saved.pruned} podados`);
  await saveSolarMeta(meta);

  // Own try/catch: a failure recording price history must never cost the directory just saved.
  try {
    const pw = await recordPricewatch(plausible, "solar");
    console.log(`[solar] pricewatch ${pw.written} ofertas, ${pw.pruned} vencidas borradas`);
  } catch (error) {
    console.error("[solar] no se pudo registrar el historial de precios", error);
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
      console.error("[solar] fallo", error);
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(1);
    });
}
