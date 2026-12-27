// Daily harvest for /depositos-y-galpones-en-alquiler-uruguay and /depositos-y-galpones-en-venta-uruguay:
// warehouses, sheds and industrial premises from InfoCasas, Casasweb and Mercado Libre.
// Rules in docs/app/DEPOSITOS.md.
//
// `--dry-run` never connects; `--json=<file>` writes `{ meta, items }` for a dev preview. Mercado Libre is
// read through the bridge of the VPS, so a dry run elsewhere goes on without it.
import "./sentry_job";
import "dotenv/config";
import { writeFileSync } from "node:fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { buildDepositos, summaryOf, zonesOf } from "./classes/depositos/build";
import { harvestCasaswebWarehouses } from "./classes/depositos/sources/casasweb";
import { harvestInfoCasasWarehouses } from "./classes/depositos/sources/infocasas";
import { harvestMlWarehouses } from "./classes/depositos/sources/mercadolibre";
import type { DepositoHarvest } from "./classes/depositos/sources/shared";
import { DEPOSITO_FRESH_DAYS, depositoChanges, depositoRefusal, depositoSeen, loadDepositoSeen, loadShownDepositos, loadStoredDepositos, saveDepositos } from "./classes/depositos/store";
import type { DepositoMeta, DepositoRun, DepositoSource } from "./classes/depositos/types";
import { fetchUsdUyuRate } from "./classes/rentals/rate";

/** The job starts at :13 and the hourly chair job takes the Mercado Libre bridge at :23. */
const ML_CLOCK_MS = 8 * 60_000;

const safely = async (task: Promise<DepositoHarvest>): Promise<DepositoHarvest> =>
  task.catch((error: unknown) => ({ readings: [], ok: false, complete: false, note: `error: ${error instanceof Error ? error.message : "desconocido"}`.slice(0, 200) }));

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run"), started = Date.now(), today = new Date().toISOString().slice(0, 10);
  const jsonOut = process.argv.find((arg) => arg.startsWith("--json="))?.slice("--json=".length);
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("No USD/UYU reference; keeping the previous directory");

  // Three different servers: none waits for another.
  const [infocasas, casasweb, mercadolibre] = await Promise.all([
    safely(harvestInfoCasasWarehouses()),
    safely(harvestCasaswebWarehouses()),
    safely(harvestMlWarehouses({ deadlineAt: started + ML_CLOCK_MS })),
  ]);
  const runs = Object.entries({ infocasas, casasweb, mercadolibre }).map(([key, run]): DepositoRun => ({ key: key as DepositoRun["key"], ok: run.ok, listings: run.readings.length, note: run.note }));
  for (const run of runs) console.log(`[depositos] ${run.ok ? "ok " : "FAIL"} ${run.key.padEnd(12)} ${run.listings} avisos :: ${run.note}`);

  const readings = [...infocasas.readings, ...casasweb.readings, ...mercadolibre.readings], read = new Set(readings.map((reading) => reading.id));
  const complete = Object.entries({ infocasas, casasweb, mercadolibre }).filter(([, run]) => run.ok && run.complete).map(([key]) => key as DepositoSource);
  // What was not read today stays on show some days: count it, and fold its twins into it.
  if (!dryRun) await appConnection().asPromise();
  const carried = dryRun ? [] : (await loadShownDepositos(today)).filter((row) => !read.has(row.listingId));
  const { rows, shown, partial, unpublished, dropped } = buildDepositos(readings, usdUyu, carried, complete);
  const meta: DepositoMeta = {
    generatedAt: new Date().toISOString(), usdUyu, listings: shown.length,
    counts: { alquiler: shown.filter((row) => row.op === "alquiler").length, venta: shown.filter((row) => row.op === "venta").length },
    runs, summary: summaryOf(shown), zones: zonesOf(shown), freshDays: DEPOSITO_FRESH_DAYS,
  };
  console.log(`[depositos] ${rows.length} propiedades leídas, ${shown.length} a la vista (${meta.counts.alquiler} en alquiler, ${meta.counts.venta} en venta), rechazados ${dropped.rechazado}, repetidos ${dropped.repetido}; ${((Date.now() - started) / 1000).toFixed(0)} s`);
  if (jsonOut) writeFileSync(jsonOut, JSON.stringify({ meta, items: rows }));
  if (dryRun) return;

  const stored = await loadStoredDepositos();
  const refusal = depositoRefusal(rows.length, stored, today);
  if (refusal) throw new Error(`${refusal}: se conserva el directorio anterior`);
  const seen = depositoSeen(await loadDepositoSeen(), readings, complete, today);
  const changes = depositoChanges(stored, rows, unpublished, today, partial, seen);
  await saveDepositos(changes, meta, seen, today);
  console.log(`[depositos] ${changes.changed.length} escritos, ${changes.same.length} sin cambios, ${changes.gone.length} borrados; ${((Date.now() - started) / 1000).toFixed(0)} s`);
}

if (require.main === module) {
  const close = async () => { if (!process.argv.includes("--dry-run") && appDbConfigured()) await appConnection().close().catch(() => undefined); };
  main().then(async () => { await close(); process.exit(0); }).catch(async (error: unknown) => {
    console.error(`[depositos] ${error instanceof Error ? error.message : "falló la corrida"}`);
    await close();
    process.exit(1);
  });
}
