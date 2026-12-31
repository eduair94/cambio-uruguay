// Dónde falta cada rubro (pm2 `currency-negocios-nichos`, todos los días) para /donde-abrir-un-negocio-uruguay.
// Lee el directorio de negocios que dejó `currency-negocios`, los locales en alquiler y la población del Censo 2023
// (versionada). De afuera trae una sola cosa, los locales en venta (classes/locales/harvest.ts): si un portal no contesta,
// siguen los leídos en los últimos días. El cálculo está en classes/negocios/nichos/build.ts.
// Con los mismos datos arma los locales para /donde-abrir-un-restaurante-uruguay (classes/negocios/nichos/comida.ts).
//
// `--dry-run` lee la base y no escribe; `--json=<archivo>` y `--food-json=<archivo>` guardan lo que se publicaría; `--no-harvest` no lee portales.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { harvestShopSales } from "./classes/locales/harvest";
import { loadKnownShopSales, loadShopSaleMeta, loadShopSales, saveShopSales, shopSaleChanges } from "./classes/locales/store";
import type { ShopSale } from "./classes/locales/types";
import { BusinessDirectoryModel, BusinessMetaModel } from "./classes/models/BusinessDirectory";
import { BusinessNichesModel } from "./classes/models/BusinessNiches";
import { FoodPremisesModel } from "./classes/models/FoodPremises";
import { RentalListingModel } from "./classes/models/RentalListing";
import { buildNiches, type NicheDirectory } from "./classes/negocios/nichos/build";
import { buildFoodPremises } from "./classes/negocios/nichos/comida";
import { loadPopulation } from "./classes/negocios/nichos/population";
import type { NichesSnapshot } from "./classes/negocios/nichos/types";
import type { BusinessMeta } from "./classes/negocios/types";
import { RUBROS } from "./classes/negocios/rubros";
import { fetchUsdUyuRate } from "./classes/rentals/rate";

/** Un aviso que no se volvió a ver en estos días ya no está: la misma cuenta que hace /alquileres-uruguay. */
const PREMISES_DAYS = 10;
/** Los locales en venta se leen una vez por día, aunque el job arranque también con cada deploy. Si faltó un portal, no cuenta. */
const SALES_HOURS = 6;

/** Los locales en venta: los de hoy, o los que quedaron si los portales no contestan. */
async function shopSales(usdUyu: number, now: Date, dryRun: boolean): Promise<ShopSale[]> {
  const at = now.toISOString(), last = await loadShopSaleMeta();
  if (!process.argv.includes("--no-harvest") && !(last?.sources.every(({ ok }) => ok) && now.getTime() - Date.parse(last.generatedAt) < SALES_HOURS * 3_600_000)) {
    const { rows, sources } = await harvestShopSales(usdUyu, now);
    for (const { source, ok, listings, note } of sources) console.log(`[nichos] en venta, ${source}: ${ok ? "" : "FALLÓ, "}${listings} avisos, ${note}`);
    if (dryRun) return rows;
    try {
      const changes = shopSaleChanges(rows, await loadKnownShopSales(), at);
      await saveShopSales(changes, { generatedAt: at, usdUyu, listings: rows.length, sources }, at);
      console.log(`[nichos] en venta: ${rows.length} locales, ${changes.changed.length} nuevos o cambiados`);
    } catch (error) {
      console.warn("[nichos] en venta: se conservan los anteriores:", error instanceof Error ? error.message : error);
    }
  }
  return loadShopSales(at);
}

const argument = (name: string): string | undefined => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
async function keep(file: string | undefined, content: unknown): Promise<void> {
  if (file) (await import("fs")).writeFileSync(file, JSON.stringify(content));
}

/** Las fotos de Facebook vencen a los pocos días. */
const imageOf = (offers: readonly { source: string; image?: string | null }[]): string | null => offers.find(({ source, image }) => source !== "facebook" && image)?.image ?? null;

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está definida: el directorio vive en la base del app");
  await appConnection().asPromise();
  const now = new Date(), dryRun = process.argv.includes("--dry-run");
  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("sin cotización del dólar no se puede comparar un alquiler con una compra");
  const sales = await shopSales(usdUyu, now, dryRun);
  const since = new Date(now.getTime() - PREMISES_DAYS * 86_400_000).toISOString();
  const [found, meta, premises, before] = await Promise.all([
    BusinessDirectoryModel.find({ key: { $in: RUBROS.map(({ key }) => key) } })
      .select({ _id: 0, key: 1, sweptAt: 1, ...Object.fromEntries(["placeId", "lat", "lng", "barrio", "department", "address", "rating", "reviews", "hours"].map(field => [`entries.${field}`, 1])) })
      .lean<NicheDirectory[]>()
      .exec(),
    BusinessMetaModel.findOne()
      .select(Object.fromEntries(RUBROS.map(({ key }) => [`rubros.${key}.sweptAt`, 1])))
      .lean<Pick<BusinessMeta, "rubros">>()
      .exec(),
    RentalListingModel.find({ propertyType: "local", lastSeen: { $gte: since } })
      .select({ _id: 0, key: 1, title: 1, department: 1, latitude: 1, longitude: 1, "officialZone.zone": 1, neighborhood: 1, priceUyu: 1, area: 1, "offers.source": 1, "offers.image": 1, "offers.details.description": 1 })
      .lean<{ key: string; title: string; department: string; offers?: { source: string; image?: string | null; details?: { description?: string | null } }[]; latitude?: number | null; longitude?: number | null; officialZone?: { zone?: string }; neighborhood?: string | null; priceUyu: number; area?: number | null }[]>()
      .exec(),
    BusinessNichesModel.findOne().select({ _id: 0, rubros: 1 }).lean<Pick<NichesSnapshot, "rubros">>().exec(),
  ]);
  // Un rubro nuevo entra cuando su primer barrido termina: a medio llenar, todas las zonas parecerían tener un hueco.
  const directories = RUBROS.flatMap(({ key }) => found.find(one => one.key === key && one.entries.length && meta?.rubros[key]?.sweptAt) ?? []);
  if (!directories.length || directories.length < (before?.rubros.length ?? 0))
    throw new Error(`faltan rubros en el directorio: hay ${directories.length} y antes hubo ${before?.rubros.length ?? 0}`);

  if (!premises.length) throw new Error("ningún local en alquiler: el directorio de alquileres no contestó como siempre");

  const population = loadPopulation();
  const rents = premises.map(row => ({ key: row.key, title: row.title, department: row.department, image: imageOf(row.offers ?? []), lat: row.latitude ?? null, lng: row.longitude ?? null, zone: row.officialZone?.zone ?? null, name: row.neighborhood || null, priceUyu: row.priceUyu, area: row.area ?? null, description: (row.offers ?? []).map(({ details }) => details?.description ?? "").join(" . ") }));
  const snapshot = buildNiches({ directories, population, premises: rents, sales, usdUyu, now });
  const tally = (verdict: string): number => snapshot.cells.filter(cell => cell.verdict === verdict).length;
  console.log(
    `[nichos] ${new Set(directories.flatMap(({ entries }) => entries.map(({ placeId }) => placeId))).size} negocios, ${premises.length} locales en alquiler, ${sales.length} en venta, ${snapshot.zones.length} zonas: ` +
      `${tally("hueco")} huecos, ${tally("posible")} posibles, ${snapshot.spots.length} puntos, ${((Date.now() - now.getTime()) / 1000).toFixed(1)} s`
  );
  await keep(argument("json"), snapshot);
  if (!dryRun) await BusinessNichesModel.updateOne({ key: snapshot.key }, { $set: snapshot }, { upsert: true });

  const started = Date.now();
  const food = buildFoodPremises({ directories, population, rents, sales, zones: snapshot.zones, now });
  if (!food) console.log("[nichos] locales para comida: todavía no se leyeron bastantes negocios de comida");
  else if (!food.premises.length) throw new Error("ningún local sirve para comida: se conserva la lista anterior");
  else {
    const { premises: shops, excluded, check } = food;
    console.log(`[nichos] ${shops.length} locales para comida (${excluded.forbidden} no la aceptan, ${excluded.indoors} adentro o arriba); aprendido de ${check.metro.places} y ${check.interior.places}, r² ${check.metro.r2} y ${check.interior.r2}, ${((Date.now() - started) / 1000).toFixed(1)} s`);
    await keep(argument("food-json"), food);
    if (!dryRun) await FoodPremisesModel.updateOne({ key: food.key }, { $set: food }, { upsert: true });
  }
  process.exit(0);
}

main().catch(error => {
  console.error("[nichos] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});
