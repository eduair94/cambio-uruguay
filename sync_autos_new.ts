// Barrido diario de los autos 0 km (docs/app/AUTOS.md, «Autos 0 km»): los avisos de Mercado Libre y los
// precios que marcas y concesionarias publican en sus webs (classes/autos/newWeb/). Sólo lee y guarda:
// el catálogo público y el precio 0 km de cada usado los arma sync_autos.ts, que ya tiene el
// diccionario de versiones y corre cada hora.
import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { loadKnownCars, saveNewCarHarvest, saveNewCarWebs } from "./classes/autos/newStore";
import { harvestNewCarWebs } from "./classes/autos/newWeb";
import { sourceEnabled } from "./classes/autos/sources";
import { autosFetchText } from "./classes/autos/sources/common";
import { harvestMercadoLibreCars } from "./classes/autos/sources/mercadolibre";
import { loadVocabularies } from "./classes/autos/store";
import { NEW_CAR_SITES } from "./classes/autos/newWeb/sites";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
const dryRun = process.argv.includes("--dry-run");

async function readMercadoLibre(): Promise<void> {
  const harvest = await harvestMercadoLibreCars({
    condition: "new",
    mode: "full",
    maxRequests: Number(process.env.AUTOS_NEW_MAX_REQUESTS || 1_500),
    maxDurationMs: Number(process.env.AUTOS_NEW_MINUTES || 45) * 60_000,
    // De a uno y espaciado: el puente es de todos los jobs (ver CAR_HARVEST_RETRY).
    concurrency: 1,
    gapMs: Number(process.env.AUTOS_ML_GAP_MS || 1_500),
    onProgress: message => console.log(message.replace("[autos]", "[autos-0km]")),
  });
  console.log(`[autos-0km] ${harvest.listings.length} avisos de ${harvest.reportedTotal ?? "?"}, ${harvest.requests} lecturas, ${harvest.failedPages} páginas fallidas${harvest.note ? `, ${harvest.note}` : ""}`);
  const file = argument("save-harvest");
  if (file) fs.writeFileSync(file, JSON.stringify(harvest));
  if (!harvest.listings.length) throw new Error("no 0 km adverts were read; keeping what is stored");
  if (dryRun) return;
  const saved = await saveNewCarHarvest(harvest);
  console.log(`[autos-0km] guardados ${saved.upserted}, borrados ${saved.removed}${saved.meta.ok ? "" : ", corrida incompleta"}`);
}

async function readWebs(): Promise<void> {
  const sites = NEW_CAR_SITES.filter(site => sourceEnabled(site.kind));
  if (!sites.length) return;
  const startedAt = Date.now();
  // Los modelos se reconocen contra lo que ya se leyó de Mercado Libre; sin base no hay con qué.
  const [known, vocabularies] = await Promise.all([loadKnownCars(), loadVocabularies()]);
  if (!known.length) throw new Error("no stored Mercado Libre adverts to identify the models with");
  const read = await harvestNewCarWebs({ readPage: url => autosFetchText(url), known, vocabularies, now: new Date(), sites });
  for (const site of read.sites) console.log(`[autos-0km] ${site.id}: ${site.listings} de ${site.offers} ofertas${site.note ? ` (${site.note})` : ""}`);
  const silent = read.sites.filter(site => !site.listings).map(site => site.id);
  if (silent.length) console.warn(`[autos-0km] webs sin autos en esta lectura: ${silent.join(", ")}`);
  console.log(`[autos-0km] webs: ${read.listings.length} autos de ${read.sites.length - silent.length} sitios, ${read.sites.reduce((sum, site) => sum + site.requests, 0)} páginas, ${Math.round((Date.now() - startedAt) / 1000)} s`);
  if (!read.listings.length) throw new Error("no 0 km car was read from any website; keeping what is stored");
  if (!dryRun) await saveNewCarWebs(read, new Date().toISOString());
}

async function main(): Promise<void> {
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const only = argument("only");
  // Cada lectura guarda lo suyo: que falle una no le quita nada a la otra, pero la corrida sale con error.
  const results = await Promise.allSettled([
    only === "webs" ? null : readMercadoLibre(),
    only === "mercadolibre" ? null : readWebs(),
  ]);
  const failures = results.flatMap(result => (result.status === "rejected" ? [result.reason] : []));
  if (failures.length) throw failures.length === 1 ? failures[0] : new AggregateError(failures, "las dos lecturas fallaron");
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-0km] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
