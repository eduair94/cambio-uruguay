// Daily harvest for /casas-contenedor-uruguay and /contenedores-uruguay: container homes, shipping and
// refrigerated containers, offices and modules, for sale and for rent, from Mercado Libre, Facebook
// Marketplace and the price lists four Uruguayan companies publish.
//
// What each advert is (home, box, office), whether it is sold or rented and in which currency are
// decided together in classes/contenedores/build.ts; the rows then go through the same per-item price
// band as every directory of the equipar family. A source that fails degrades the run, and a run that
// published almost nothing never overwrites a directory that was right yesterday.
//
// `--dry-run` never connects; `--json=<file>` writes `{ meta, items }` for a dev preview;
// `--only-companies` reads just the price lists.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { writeFileSync } from "node:fs";
import { recordTitleContacts } from "./classes/advertcontacts/harvest";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { buildContenedores, summaryOf } from "./classes/contenedores/build";
import { harvestCompanies } from "./classes/contenedores/companies";
import { harvestContainersFromMl } from "./classes/contenedores/mercadolibre";
import { CONTENEDOR_SPEC } from "./classes/contenedores/registry";
import {
  CONTENEDOR_FRESH_DAYS,
  countFreshContenedores,
  loadContenedorDescriptions,
  repairContenedorTitles,
  saveContenedorListings,
  saveContenedorMeta,
} from "./classes/contenedores/store";
import type { ContenedorMeta } from "./classes/contenedores/types";
import type { EquiparSourceRun } from "./classes/equipar/types";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";
import { harvestFacebookMarketplace } from "./classes/retail/sources/facebook";
import type { RetailSourceResult } from "./classes/retail/types";

/** The job starts at :13 and the hourly chair job takes the Mercado Libre bridge at :23. */
const ML_CLOCK_MS = 8 * 60_000;
/** 6 wordings and 12 interior anchors; the lists measured on 26/12/2026 ended before 40 cards. */
const FB_DEPTH = { maxScrolls: 20, minutes: 30 } as const;
/** A run that published fewer than this fraction of what is fresh in the directory is an outage. */
const THIN_RUN_FLOOR = 0.4;

const argValue = (name: string): string | null => {
  const hit = process.argv.find((arg) => arg.startsWith(`${name}=`));
  return hit ? hit.slice(name.length + 1) : null;
};

const safely = async (task: () => Promise<RetailSourceResult>): Promise<RetailSourceResult> => {
  try {
    return await task();
  } catch (error) {
    return { listings: [], ok: false, note: `error: ${(error as Error).message}`.slice(0, 200) };
  }
};

export async function main(): Promise<void> {
  if (!process.env.APP_MONGO_URI && process.env.MONGO_URI) process.env.APP_MONGO_URI = process.env.MONGO_URI;
  const dryRun = process.argv.includes("--dry-run");
  const onlyCompanies = process.argv.includes("--only-companies");
  const jsonOut = argValue("--json");
  if (onlyCompanies && !dryRun) throw new Error("[contenedores] --only-companies sólo con --dry-run: publicaría un directorio sin avisos");
  if (!dryRun && !appDbConfigured()) {
    throw new Error("[contenedores] APP_MONGO_URI/MONGO_URI is missing — refusing to write the wrong database");
  }

  const startedAt = Date.now();
  const today = new Date().toISOString().slice(0, 10);
  const skipped: RetailSourceResult = { listings: [], ok: true, note: "omitida" };
  const [ml, facebook, companies, usdUyu, freshCount] = await Promise.all([
    onlyCompanies ? skipped : safely(() => harvestContainersFromMl({ deadlineAt: startedAt + ML_CLOCK_MS })),
    onlyCompanies ? skipped : safely(() => harvestFacebookMarketplace([CONTENEDOR_SPEC], Infinity, { depth: FB_DEPTH })),
    safely(() => harvestCompanies()),
    fetchUsdUyuRate(),
    dryRun ? 0 : countFreshContenedores(today),
  ]);
  const runs: EquiparSourceRun[] = (
    [
      ["mercadolibre", "Mercado Libre Uruguay", ml],
      ["facebook", "Facebook Marketplace", facebook],
      ["empresas", "Listas de precios de empresas", companies],
    ] as const
  ).map(([key, label, run]) => ({ key, label, adapter: key, listings: run.listings.length, ok: run.ok, note: run.note }));
  for (const run of runs) console.log(`[contenedores] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(14)} ${run.listings} avisos :: ${run.note}`);
  if (!usdUyu) throw new Error("[contenedores] no USD reference rate — refusing to publish prices that cannot be compared");

  // A Marketplace advert Facebook marks sold, reserved or paused leaves before anything is built.
  const unavailable = dryRun ? new Map() : await loadFacebookUnavailable();
  const available = dropUnavailableFacebook([...ml.listings, ...facebook.listings, ...companies.listings], unavailable);
  if (available.dropped) console.log(`[contenedores] facebook no disponibles fuera: ${available.dropped}`);

  const descriptions = dryRun ? new Map<string, string>() : await loadContenedorDescriptions(available.kept);
  const { rows, dropped } = buildContenedores(available.kept, usdUyu, descriptions);
  const published = rows.filter((row) => !row.suspect);
  const count = (test: (row: (typeof rows)[number]) => boolean): number => published.filter(test).length;
  const meta: ContenedorMeta = {
    generatedAt: new Date().toISOString(),
    usdUyu,
    listings: published.length,
    counts: {
      store: count((row) => row.source === "store"),
      mercadolibre: count((row) => row.source === "mercadolibre"),
      facebook: count((row) => row.source === "facebook"),
      casa: count((row) => row.kind === "casa"),
      contenedor: count((row) => row.kind !== "casa"),
    },
    runs,
    summary: summaryOf(published),
    freshDays: CONTENEDOR_FRESH_DAYS,
  };
  console.log(
    `[contenedores] ${published.length} avisos publicables de ${available.kept.length} leídos (casas ${meta.counts.casa}, contenedores y módulos ${meta.counts.contenedor}); ` +
      `fuera: ${Object.entries(dropped).map(([why, n]) => `${why} ${n}`).join(", ")}, dudosos ${rows.length - published.length}; ${((Date.now() - startedAt) / 1000).toFixed(1)}s`
  );

  if (jsonOut) {
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows }, null, 1));
    console.log(`[contenedores] escrito ${jsonOut}`);
  }
  if (dryRun) return;

  // A first run has nothing fresh stored, so it can never trip this.
  if (freshCount > 0 && published.length < freshCount * THIN_RUN_FLOOR) {
    throw new Error(`[contenedores] sólo ${published.length} avisos contra ${freshCount} vigentes — se conserva el directorio anterior`);
  }
  // The price lists alone are not the directory: without an advert the first run waits for the next one.
  if (!ml.ok && !facebook.ok) throw new Error("[contenedores] ni Mercado Libre ni Marketplace contestaron — no se publica");

  await recordTitleContacts(available.kept, "contenedores");
  const saved = await saveContenedorListings(rows, today);
  console.log(`[contenedores] avisos: ${saved.written} escritos, ${saved.pruned} podados`);
  // Saving unmarked the rows kept; the dropped ones get their verdict back (fbphotos/unavailable.ts).
  const remarked = await markDroppedFacebookRows("contenedorlistings", available.droppedIds, unavailable);
  if (remarked) console.log(`[contenedores] facebook no disponibles marcadas: ${remarked}`);
  await saveContenedorMeta(meta);

  // Own try/catch: failing to clean an old stored title must not cost the directory just saved.
  try {
    const cleaned = await repairContenedorTitles(today);
    if (cleaned) console.log(`[contenedores] títulos guardados sin contacto: ${cleaned}`);
  } catch (error) {
    console.error("[contenedores] no se pudieron limpiar los títulos guardados", error);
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
      console.error("[contenedores] fallo", error);
      if (!dryRun && appDbConfigured()) await appConnection().close().catch(() => undefined);
      process.exit(1);
    });
}
