// Desarmaderos y casas de autopartes de todo el país (pm2 `currency-desarmaderos`, días 1 y 15) para
// /desarmaderos-de-autos-uruguay: las fichas de Google Maps cuyo NOMBRE dice el rubro
// (classes/desarmaderos/google.ts) en UN documento de la base del APP (`desarmaderossnapshots`).
//
// El teléfono no se guarda: se pide a Google al tocar el botón (/api/desarmaderos/contacto/<id>).
// No pisa lo publicado con una lectura flaca ni con la mitad de las consultas caídas: sale con 1.
// `--dry-run` lee y muestra sin escribir; `--force` relee aunque la última lectura sea de esta semana.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { uyDay } from "./classes/armadores/build";
import { readGooglePlaces } from "./classes/armadores/sources/google";
import { DESARMADERO_MIN_GAP_DAYS, daysBetween, mergeDesarmaderos, readIsThin } from "./classes/desarmaderos/build";
import { DESARMADERO_RADIUS_M, DESARMADERO_SEARCHES, desarmaderoEntry } from "./classes/desarmaderos/google";
import { DESARMADEROS_KEY, type DesarmaderoEntry, type DesarmaderosSnapshot } from "./classes/desarmaderos/types";
import { DesarmaderosSnapshotModel } from "./classes/models/DesarmaderosSnapshot";
import { areaLocator } from "./classes/propertyzones/geo";
import { INE_DISPLAY_NAMES } from "./classes/propertyzones/names";
import { loadOfficialPropertyZoneGeometry } from "./classes/propertyzones/sources/geometry";

const GOOGLE_BASE = process.env.ARMADORES_GMAPS_URL || process.env.STORES_GMAPS_URL || "http://127.0.0.1:2221";

function barrioLocator(): (lng: number, lat: number) => string | null {
  const zones = loadOfficialPropertyZoneGeometry().zones;
  const locate = areaLocator(zones.map(zone => ({ id: zone.officialCode, geometry: zone.geometry })));
  return (lng, lat) => INE_DISPLAY_NAMES[locate(lng, lat) ?? ""] ?? null;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured() && !dryRun) {
    console.error("[desarmaderos] APP_MONGO_URI no está definida: el directorio vive en la base del app. No se corre.");
    process.exit(1);
  }
  if (appDbConfigured()) await appConnection().asPromise();
  const now = new Date();
  const day = uyDay(now);
  const previous = appDbConfigured()
    ? await DesarmaderosSnapshotModel.findOne({ key: DESARMADEROS_KEY }).lean<DesarmaderosSnapshot>().exec()
    : null;
  if (previous && !dryRun && !process.argv.includes("--force") && daysBetween(previous.readAt, day) < DESARMADERO_MIN_GAP_DAYS) {
    console.log(`[desarmaderos] leído el ${previous.readAt}: no hace falta releer.`);
    process.exit(0);
  }

  const read = await readGooglePlaces({ base: GOOGLE_BASE, searches: DESARMADERO_SEARCHES, radiusM: DESARMADERO_RADIUS_M });
  console.log(`[desarmaderos] ${read.places.length} fichas en ${read.calls} consultas (${read.failed} fallidas)`);
  if (read.failed * 2 > read.calls) {
    console.error("[desarmaderos] más de la mitad de las consultas fallaron; no se escribe.");
    process.exit(1);
  }
  const locate = barrioLocator();
  const fresh = read.places.map(place => desarmaderoEntry(place, locate, day)).filter((entry): entry is DesarmaderoEntry => !!entry);
  const thin = readIsThin(fresh, previous?.entries ?? []);
  const entries = mergeDesarmaderos(previous?.entries ?? [], fresh, day);
  const departments = new Set(entries.map(entry => entry.department)).size;
  console.log(`[desarmaderos] ${entries.length} negocios en ${departments} departamentos (${fresh.length} leídos hoy)`);
  if (dryRun) {
    const jsonOut = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
    if (jsonOut) (await import("fs")).writeFileSync(jsonOut, JSON.stringify({ key: DESARMADEROS_KEY, generatedAt: now.toISOString(), readAt: day, entries }, null, 2));
    for (const entry of entries) console.log(`  ${entry.kind.padEnd(11)} ${entry.department} · ${entry.barrio ?? entry.locality ?? "—"} | ${entry.name} | ${entry.address ?? "—"}`);
    if (thin) console.log(`[desarmaderos] no se habría escrito: ${thin}`);
    process.exit(0);
  }
  if (thin) {
    console.error(`[desarmaderos] ${thin}; no se pisa lo publicado.`);
    process.exit(1);
  }
  const snapshot: DesarmaderosSnapshot = { key: DESARMADEROS_KEY, generatedAt: now.toISOString(), readAt: day, entries };
  await DesarmaderosSnapshotModel.updateOne({ key: DESARMADEROS_KEY }, { $set: snapshot }, { upsert: true });
  console.log(`[desarmaderos] guardado ${snapshot.generatedAt}`);
  process.exit(0);
}

main().catch(error => {
  console.error("[desarmaderos] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});
