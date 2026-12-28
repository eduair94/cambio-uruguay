// Directorio de negocios de Uruguay (pm2 `currency-negocios`, todos los días) para /negocios-uruguay:
// dentistas, ferreterías, farmacias… de Google Maps, con lo que cada uno dice en su propio sitio web.
// La corrida está en classes/negocios/run.ts; docs/app/NEGOCIOS.md cuenta por qué es así.
//
// Barre un rubro por corrida, el que tiene 26 días o más (la primera vez, todos), así que pm2 puede lanzarlo
// a cualquier hora sin costo. Cada pedido pago se anota antes de hacerse y se guarda apenas contesta.
//
// `--dry-run` no toca la base ni le pregunta a Google; `--dry-run --refresh --rubro=<x>` sí le pregunta.
// `--rubro=<x>` barre ése aunque no le toque; `--json=<archivo>` guarda lo que se publicaría.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { uyDay } from "./classes/armadores/build";
import { BusinessPlaceModel } from "./classes/models/BusinessDirectory";
import { checkDentalPrices } from "./classes/negocios/dentalCheck";
import { RUBROS, rubroOf } from "./classes/negocios/rubros";
import { runNegocios } from "./classes/negocios/run";
import { memoryStore, mongoStore } from "./classes/negocios/store";
import { whatsappReader } from "./classes/negocios/whatsapp";
import { areaLocator } from "./classes/propertyzones/geo";
import { INE_DISPLAY_NAMES } from "./classes/propertyzones/names";
import { loadContactOptOuts } from "./classes/autos/store";
import { carContactHash } from "./classes/autos/contacts/optout";
import { loadOfficialPropertyZoneGeometry } from "./classes/propertyzones/sources/geometry";

const GOOGLE_BASE = process.env.ARMADORES_GMAPS_URL || process.env.STORES_GMAPS_URL || "http://127.0.0.1:2221";
/** Sitios web y lecturas de Claude: lo que no entre sigue mañana. */
const MINUTES = 45;

const argOf = (name: string): string | undefined => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const only = argOf("rubro");
  if (only && !rubroOf(only)) {
    console.error(`[negocios] rubro desconocido: ${only}. Hay ${RUBROS.map(rubro => rubro.key).join(", ")}.`);
    process.exit(1);
  }
  if (!dryRun) {
    if (!appDbConfigured()) {
      console.error("[negocios] APP_MONGO_URI no está definida: el directorio vive en la base del app. No se corre.");
      process.exit(1);
    }
    await appConnection().asPromise();
    await BusinessPlaceModel.createIndexes();
  }
  const zones = loadOfficialPropertyZoneGeometry().zones;
  const area = areaLocator(zones.map(zone => ({ id: zone.officialCode, geometry: zone.geometry })));
  const now = new Date();
  const memory = memoryStore();
  const store = dryRun ? memory : mongoStore;
  // El que pidió que no usen su número lo pidió para todo el sitio.
  const optedOut = dryRun ? new Set<string>() : await loadContactOptOuts();
  const whatsapp = whatsappReader(process.env, phone => optedOut.has(carContactHash(phone)));
  if (!whatsapp) console.warn("[negocios] sin WHATSAPP_CHECKER_KEY: no se mira quién tiene WhatsApp");
  const ok = await runNegocios({
    store,
    googleBase: GOOGLE_BASE,
    locate: (lng, lat) => INE_DISPLAY_NAMES[area(lng, lat) ?? ""] ?? null,
    now,
    day: uyDay(now),
    until: Date.now() + MINUTES * 60_000,
    only,
    whatsapp,
    noGoogle: dryRun && !process.argv.includes("--refresh"),
  });
  try {
    console.log(`[negocios] ${await checkDentalPrices({ store, day: uyDay(now), now })}`);
  } catch (error) {
    // El directorio ya salió: de una revisión que no corre avisa classes/freshness.
    console.warn("[negocios] precios de dentista:", error instanceof Error ? error.message : error);
  }
  const json = argOf("json");
  if (dryRun && json) (await import("fs")).writeFileSync(json, JSON.stringify(Object.fromEntries(memory.published), null, 2));
  process.exit(ok ? 0 : 1);
}

main().catch(error => {
  console.error("[negocios] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});
