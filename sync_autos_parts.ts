// Daily spare-parts reading for the buying advisor (/que-auto-comprar-uruguay): six parts per model
// on Mercado Libre Uruguay through the :9656 bridge (classes/autos/repuestosHarvest.ts). Private APP
// DB rows in `carpartsprices`; sync_autos.ts turns them into the published index.
//
//   node dist/sync_autos_parts.js                         due models, oldest reading first
//   node dist/sync_autos_parts.js --dry-run --models=a,b  read those models, print, write nothing
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import {
  PARTS_MAX_AGE_DAYS, activeHolds, bridgeWindowOpen, harvestParts, planPartsTargets, shouldReplacePartsRecord,
  type CarPartsTarget, type PartsHolds,
} from "./classes/autos/repuestosHarvest";
import { withNewCarModels } from "./classes/autos/modelTargets";
import { loadNewCatalogMeta } from "./classes/autos/newStore";
import { loadCarPartsRecords, loadCatalogMeta, loadElectricModels, loadHarvestMeta, saveCarPartsRecords } from "./classes/autos/store";
import { CarHarvestMetaModel } from "./classes/models/CarHarvestMeta";
import { fetchUsdUyuRate } from "./classes/rentals/rate";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

/** The same floor as the advisor snapshot (classes/autos/advisor.ts): below it no model gets advice. */
const MIN_LISTINGS = 12;
/** Un modelo que se vende 0 km entra antes: recién llegado, tarda en juntar doce avisos. */
const MIN_NEW_LISTINGS = 5;
/** Un eléctrico, con dos: casi todos son modelos nuevos acá, y si hay repuestos es lo primero que se pregunta. */
const MIN_ELECTRIC_LISTINGS = 2;
const META_KEY = "uy-cars-parts";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const now = new Date();
  const only = argument("models")?.split(",").map(slug => slug.trim()).filter(Boolean);
  if (!only && !process.env.AUTOS_PARTS_ANY_TIME && !bridgeWindowOpen(now)) {
    const minute = String(now.getUTCMinutes()).padStart(2, "0");
    console.log(`[autos-parts] arrancó a las :${minute}, fuera del hueco del puente (:11); sale sin leer`);
    return;
  }
  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("No current USD/UYU reference; parts in dollars cannot be converted");
  const [meta, newMeta, electric] = await Promise.all([loadCatalogMeta(), loadNewCatalogMeta(), loadElectricModels()]);
  const catalog = withNewCarModels(meta?.models ?? [], newMeta?.models ?? []);
  const models: CarPartsTarget[] = catalog
    .filter(model => model.listings >= MIN_LISTINGS || model.newListings >= MIN_NEW_LISTINGS || (model.listings >= MIN_ELECTRIC_LISTINGS && electric.has(model.slug)))
    .map(model => ({ marketSlug: model.slug, brand: model.brand, model: model.model, adverts: model.listings }));
  // Los hermanos salen de TODO el catálogo, no sólo de los modelos que se leen: un "C4 Cactus"
  // con pocos avisos igual tiene que impedir que sus repuestos se cuenten como del C4.
  const byBrand = new Map<string, string[]>();
  for (const model of catalog) byBrand.set(model.brand, [...(byBrand.get(model.brand) ?? []), model.model]);
  for (const model of models) model.siblings = (byBrand.get(model.brand) ?? []).filter(name => name !== model.model);
  const previous = new Map((await loadCarPartsRecords()).map(record => [record.marketSlug, record] as const));
  const holds = activeHolds(((await loadHarvestMeta(META_KEY))?.held ?? {}) as PartsHolds, now);
  const due = only
    ? models.filter(model => only.includes(model.marketSlug))
    : planPartsTargets(models, previous, now, PARTS_MAX_AGE_DAYS, holds);
  // Diez minutos: el hueco del puente entre :11 y :21. El ritmo lo dan las seis corridas por día.
  const minutes = Number(process.env.AUTOS_PARTS_MINUTES || 10);
  console.log(`[autos-parts] ${models.length} models with ${MIN_LISTINGS}+ adverts (or ${MIN_NEW_LISTINGS}+ 0 km, or ${MIN_ELECTRIC_LISTINGS}+ electric), ${previous.size} read before, ${due.length} due, ${Object.keys(holds).length} en espera, ${minutes} min`);
  const result = await harvestParts(due, {
    usdUyu,
    now,
    gapMs: Number(process.env.AUTOS_PARTS_GAP_MS || 2_000),
    maxDurationMs: minutes * 60_000,
  });
  console.log(`[autos-parts] ${result.requests} searches, ${result.records.length} models read${result.note ? `, ${result.note}` : ""}`);
  if (result.refused.length) console.log(`[autos-parts] sin lectura completa: ${result.refused.join(", ")}`);
  if (dryRun) {
    // Una línea por pieza: cuántas ofertas pasaron, cuántas declaran años y si la página vino cortada.
    for (const record of result.records.slice(0, 5)) {
      console.log(`[autos-parts] ${record.marketSlug}`);
      for (const read of record.reads ?? []) {
        const dated = read.offers.filter(offer => offer.years).length;
        console.log(`  ${read.key}: ${read.offers.length} ofertas (${dated} con años), ${read.read}/${read.total} leídas`);
      }
    }
    return;
  }
  // Una lectura flaca no pisa una buena (classes/autos/repuestosHarvest.ts): el modelo queda con su
  // relevamiento anterior y espera unos días antes de volver a la cola.
  const kept = result.records.filter(record => shouldReplacePartsRecord(previous.get(record.marketSlug), record));
  if (kept.length < result.records.length) {
    console.log(`[autos-parts] ${result.records.length - kept.length} lecturas flacas no pisan la anterior`);
  }
  await saveCarPartsRecords(kept);
  const finishedAt = new Date().toISOString();
  const saved = new Set(kept.map(record => record.marketSlug));
  const unsaved = [...result.refused, ...result.records.map(record => record.marketSlug).filter(slug => !saved.has(slug))];
  const held: PartsHolds = Object.fromEntries([
    ...Object.entries(holds).filter(([slug]) => !saved.has(slug)),
    ...unsaved.map(slug => [slug, finishedAt] as const),
  ]);
  await CarHarvestMetaModel.updateOne(
    { key: META_KEY },
    { $set: { updatedAt: finishedAt, data: {
      finishedAt, models: models.length, due: due.length, requests: result.requests, written: kept.length,
      held, note: result.note, ok: result.note !== "puente sin respuesta",
    } } },
    { upsert: true },
  );
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-parts] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
