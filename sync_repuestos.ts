// El directorio de repuestos de autos (/repuestos-de-autos-uruguay): lee cinco fuentes a la vez, identifica
// cada aviso contra el diccionario de /autos-usados-uruguay y guarda en la APP DB `carpartlistings`.
// Diseño: docs/superpowers/specs/2026-12-21-directorio-repuestos-design.md. Uso: docs/app/REPUESTOS.md.
//
//   node dist/sync_repuestos.js                     corrida normal
//   node dist/sync_repuestos.js --dry-run --pages=5 pocas páginas de cada fuente, muestra y no escribe
//
// Una fuente que falla degrada la corrida y no borra nada: sus filas se siguen publicando hasta su
// `freshUntil`. Sale con 1 sólo si ninguna fuente trajo un aviso.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { buildCarDictionary } from "./classes/autos/catalog/dictionary";
import { slugify } from "./classes/autos/normalize";
import { bridgeWindowOpen } from "./classes/autos/repuestosHarvest";
import { loadVocabularies } from "./classes/autos/store";
import { loadItemPhotos } from "./classes/fbphotos/store";
import { dropUnavailableFacebook, loadFacebookUnavailable, markDroppedFacebookRows } from "./classes/fbphotos/unavailable";
import { fetchUsdUyuRate } from "./classes/rentals/rate";
import { buildPartRow, type PartContext } from "./classes/repuestos/build";
import { withPartsModels } from "./classes/repuestos/dictionary";
import { harvestGil } from "./classes/repuestos/sources/gil";
import { harvestMlParts } from "./classes/repuestos/sources/mercadolibre";
import { vehiclesForParts, withCopiedPhotos } from "./classes/repuestos/sources/vehicles";
import { WOO_PARTS_STORES, harvestWooParts } from "./classes/repuestos/sources/woo";
import {
  ensurePartIndexes, fillMissingPriced, loadDictionaryRows, loadPartsState, loadVehicleAdverts, pruneParts, publishPartsMeta, saveParts, savePartsState,
} from "./classes/repuestos/store";
import type { CarPartListing, PartSource, PartSourceRun, RawPart } from "./classes/repuestos/types";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

const MINUTE = 60_000;
/** Un diccionario más chico que esto es una lectura rota, y dejaría miles de piezas sin su auto. */
const MIN_DICTIONARY_MODELS = 200;
const GIL_PAGES = 330;
const GIL_FIRST_PASS_PAGES = 1_400;

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const pages = Number(argument("pages")) || null;
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const now = new Date();
  const at = now.toISOString();
  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("No current USD/UYU reference; parts in dollars cannot be converted");

  const cars = buildCarDictionary(await loadDictionaryRows(now), await loadVocabularies());
  if (cars.models.length < MIN_DICTIONARY_MODELS) throw new Error(`Only ${cars.models.length} models in the car dictionary`);
  const dictionary = withPartsModels(cars);
  const context: PartContext = { dictionary, usdUyu, maxYear: now.getUTCFullYear() + 1 };
  console.log(`[repuestos] diccionario: ${dictionary.brands.length} marcas, ${dictionary.models.length} modelos`);

  if (!dryRun) {
    const filled = await fillMissingPriced();
    if (filled) console.log(`[repuestos] ${filled} filas viejas completadas con si tienen precio`);
    await ensurePartIndexes();
  }
  const state = await loadPartsState();
  const samples: CarPartListing[] = [];
  /** Identifica y guarda un tramo; devuelve cuántas filas quedaron publicadas. */
  const publish = async (parts: readonly RawPart[]): Promise<number> => {
    const seenAt = new Map<string, string>();
    const rows = parts.flatMap(part => {
      const row = buildPartRow(part, context);
      if (row && part.seenAt) seenAt.set(row.listingId, part.seenAt);
      return row ?? [];
    });
    if (dryRun) samples.push(...rows);
    else if (rows.length) await saveParts(rows, new Date().toISOString(), seenAt);
    return rows.length;
  };

  const run = async (source: PartSource, task: () => Promise<Omit<PartSourceRun, "source">>): Promise<PartSourceRun> => {
    const started = Date.now();
    // El error se guarda y se publica como texto fijo: un mensaje de red nombra equipos internos.
    const result = await task().catch((error: unknown) => {
      console.error(`[repuestos] ${source}:`, error);
      return { ok: false, read: 0, published: 0, requests: 0, note: "falló la lectura" };
    });
    console.log(`[repuestos] ${source}: ${result.read} leídos, ${result.published} publicados, ${result.requests} pedidos, ${Math.round((Date.now() - started) / 1000)} s${result.note ? ` (${result.note})` : ""}`);
    return { source, ...result };
  };

  const gil = run("gil", async () => {
    // La primera vuelta recorre el catálogo entero; después, un cuarto por día.
    const firstPass = state.isNew;
    let published = 0;
    const result = await harvestGil({
      startPage: state.gilNextPage,
      maxPages: pages ?? (Number(process.env.REPUESTOS_GIL_PAGES) || (firstPass ? GIL_FIRST_PASS_PAGES : GIL_PAGES)),
      gapMs: Number(process.env.REPUESTOS_GIL_GAP_MS) || 2_500,
      maxDurationMs: (firstPass ? 110 : 40) * MINUTE,
      onBatch: async (parts, nextPage) => {
        published += await publish(parts);
        if (!dryRun) await savePartsState({ gilNextPage: nextPage }, new Date().toISOString());
      },
    });
    return { ok: result.ok, read: result.read, published, requests: result.requests, note: result.note };
  });

  const stores = WOO_PARTS_STORES.map(store => run(store.source, async () => {
    const result = await harvestWooParts(store, { gapMs: 1_500, maxDurationMs: 25 * MINUTE, maxPages: pages ?? undefined });
    return { ok: result.ok, read: result.parts.length, published: await publish(result.parts), requests: result.requests, note: result.note };
  }));

  const vehicles = run("facebook", async () => {
    const { cards, listings } = await loadVehicleAdverts(now);
    // Lo que Facebook da por vendido, reservado o pausado sale antes de publicar (classes/fbphotos/unavailable.ts).
    const unavailable = dryRun ? new Map() : await loadFacebookUnavailable();
    const available = dropUnavailableFacebook(vehiclesForParts(cards, listings, dictionary), unavailable, part => (part.source === "facebook" ? part.sourceId : null));
    if (available.dropped) console.log(`[repuestos] facebook no disponibles fuera: ${available.dropped}`);
    const ids = available.kept.filter(part => part.source === "facebook").map(part => part.sourceId);
    // Sin las copias se publica igual, con la foto de la tarjeta.
    const parts = withCopiedPhotos(available.kept, await loadItemPhotos(ids).catch(() => new Map<string, string[]>()));
    let published = 0;
    // Un tramo es de una sola fuente: cada una tiene su propia frescura.
    for (const source of ["facebook", "mercadolibre"] as const) published += await publish(parts.filter(part => part.source === source));
    if (!dryRun) await markDroppedFacebookRows("carpartlistings", available.droppedIds, unavailable);
    return { ok: cards.length > 0, read: cards.length + listings.length, published, requests: 0, note: null };
  });

  const work: Array<Promise<PartSourceRun>> = [gil, ...stores, vehicles];
  if (bridgeWindowOpen(now) || process.env.REPUESTOS_ML_ANY_TIME) {
    const brands = new Set(dictionary.brands.map(brand => brand.slug));
    work.push(run("mercadolibre", async () => {
      const result = await harvestMlParts({
        cursor: state.mlCursor, gapMs: 1_500, maxDurationMs: (pages ? 1 : 9) * MINUTE, isCarBrand: name => brands.has(slugify(name)),
      });
      const published = await publish(result.parts);
      if (!dryRun) await savePartsState({ mlCursor: result.cursor }, new Date().toISOString());
      return { ok: result.ok, read: result.parts.length, published, requests: result.requests, note: result.note };
    }));
  } else {
    console.log("[repuestos] fuera del hueco del puente (:11): esta corrida no lee Mercado Libre");
  }

  const runs = await Promise.all(work);
  if (dryRun) {
    const withModel = samples.filter(row => row.modelSlugs.length).length;
    const withPiece = samples.filter(row => row.piece).length;
    console.log(`[repuestos] ${samples.length} filas, ${withModel} con modelo, ${withPiece} con pieza`);
    for (const row of samples.filter((_, index) => index % Math.ceil(samples.length / 25) === 0)) {
      console.log(`  ${row.listingId} | ${row.title} | ${row.piece ?? row.system} | ${row.modelSlugs.join(",") || row.modelLabel} | ${row.yearFrom ?? ""}-${row.yearTo ?? ""} | ${row.priceUyu ?? "a consultar"}`);
    }
    return;
  }
  const pruned = await pruneParts(at);
  const meta = await publishPartsMeta(runs, usdUyu, new Date().toISOString());
  console.log(`[repuestos] publicados ${meta.total} avisos de ${meta.brands.length} marcas; ${pruned} viejos borrados`);
  if (runs.every(result => result.published === 0)) throw new Error("No source returned a single advert");
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[repuestos] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
