// Dónde falta cada rubro (pm2 `currency-negocios-nichos`, todos los días) para /donde-abrir-un-negocio-uruguay.
// No le pregunta nada a nadie: lee el directorio de negocios que dejó `currency-negocios`, los locales en alquiler y la
// población del Censo 2023 (versionada). El cálculo está en classes/negocios/nichos/build.ts.
//
// `--dry-run` lee la base y no escribe; `--json=<archivo>` guarda lo que se publicaría.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { BusinessDirectoryModel, BusinessMetaModel } from "./classes/models/BusinessDirectory";
import { BusinessNichesModel } from "./classes/models/BusinessNiches";
import { RentalListingModel } from "./classes/models/RentalListing";
import { buildNiches, type NicheDirectory } from "./classes/negocios/nichos/build";
import { loadPopulation } from "./classes/negocios/nichos/population";
import type { NichesSnapshot } from "./classes/negocios/nichos/types";
import type { BusinessMeta } from "./classes/negocios/types";
import { RUBROS } from "./classes/negocios/rubros";

/** Un aviso que no se volvió a ver en estos días ya no está: la misma cuenta que hace /alquileres-uruguay. */
const PREMISES_DAYS = 10;

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI no está definida: el directorio vive en la base del app");
  await appConnection().asPromise();
  const now = new Date();
  const since = new Date(now.getTime() - PREMISES_DAYS * 86_400_000).toISOString();
  const [found, meta, premises, before] = await Promise.all([
    BusinessDirectoryModel.find({ key: { $in: RUBROS.map(({ key }) => key) } })
      .select({ _id: 0, key: 1, sweptAt: 1, ...Object.fromEntries(["lat", "lng", "barrio", "department", "address", "rating", "reviews", "hours"].map(field => [`entries.${field}`, 1])) })
      .lean<NicheDirectory[]>()
      .exec(),
    BusinessMetaModel.findOne()
      .select(Object.fromEntries(RUBROS.map(({ key }) => [`rubros.${key}.sweptAt`, 1])))
      .lean<Pick<BusinessMeta, "rubros">>()
      .exec(),
    RentalListingModel.find({ propertyType: "local", lastSeen: { $gte: since } })
      .select({ _id: 0, latitude: 1, longitude: 1, "officialZone.zone": 1, neighborhood: 1, priceUyu: 1, area: 1 })
      .lean<{ latitude?: number | null; longitude?: number | null; officialZone?: { zone?: string }; neighborhood?: string | null; priceUyu: number; area?: number | null }[]>()
      .exec(),
    BusinessNichesModel.findOne().select({ _id: 0, rubros: 1 }).lean<Pick<NichesSnapshot, "rubros">>().exec(),
  ]);
  // Un rubro nuevo entra cuando su primer barrido termina: a medio llenar, todas las zonas parecerían tener un hueco.
  const directories = RUBROS.flatMap(({ key }) => found.find(one => one.key === key && one.entries.length && meta?.rubros[key]?.sweptAt) ?? []);
  if (!directories.length || directories.length < (before?.rubros.length ?? 0))
    throw new Error(`faltan rubros en el directorio: hay ${directories.length} y antes hubo ${before?.rubros.length ?? 0}`);

  if (!premises.length) throw new Error("ningún local en alquiler: el directorio de alquileres no contestó como siempre");

  const snapshot = buildNiches({
    directories,
    population: loadPopulation(),
    premises: premises.map(row => ({ lat: row.latitude ?? null, lng: row.longitude ?? null, zone: row.officialZone?.zone ?? null, name: row.neighborhood || null, priceUyu: row.priceUyu, area: row.area ?? null })),
    now,
  });
  const tally = (verdict: string): number => snapshot.cells.filter(cell => cell.verdict === verdict).length;
  console.log(
    `[nichos] ${directories.reduce((sum, one) => sum + one.entries.length, 0)} negocios, ${premises.length} locales en alquiler, ${snapshot.zones.length} zonas: ` +
      `${tally("hueco")} huecos, ${tally("posible")} posibles, ${snapshot.spots.length} puntos, ${((Date.now() - now.getTime()) / 1000).toFixed(1)} s`
  );
  const json = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
  if (json) (await import("fs")).writeFileSync(json, JSON.stringify(snapshot));
  if (!process.argv.includes("--dry-run")) await BusinessNichesModel.updateOne({ key: snapshot.key }, { $set: snapshot }, { upsert: true });
  process.exit(0);
}

main().catch(error => {
  console.error("[nichos] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});
