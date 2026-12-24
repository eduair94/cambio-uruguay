// Lo que se FIRMA por barrio de Montevideo, según el INE (pm2 app `currency-ine-rents`).
//
// Baja las dos planillas de alquileres por barrio de los Indicadores de Actividad Inmobiliaria y
// escribe UN documento (`inerentsnapshots`) en la base del APP: es el bloque «Lo que se firma» de
// /alquiler/montevideo/<barrio>.
//
// El INE agrega un mes por vez y sin fecha fija, así que se mira todos los días: son dos archivos
// chicos y el mes nuevo aparece en la página al día siguiente.
//
// Nunca deja la página peor: una planilla que no cierra, más vieja, con menos contratos o con zonas
// renombradas no se escribe (`buildSnapshot`, `refuseReasons`). `--dry-run` no toca la base.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { fetchIneRents, LATE_AFTER_MONTHS, monthsBehind, refuseReasons } from "./classes/inerents/refresh";
import { loadIneRents, saveIneRents } from "./classes/inerents/store";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && !appDbConfigured()) {
    console.error(
      "[ine-rents] APP_MONGO_URI is not set — refusing to run: the snapshot lives in the Nuxt app's database " +
        "(copy the value from app/.env's MONGO_URI)."
    );
    process.exit(1);
  }

  try {
    const previous = appDbConfigured() ? await loadIneRents() : null;
    const snapshot = await fetchIneRents();
    console.log(
      `[ine-rents] ${snapshot.period}: $ ${snapshot.montevideo.average} de promedio, ` +
        `${snapshot.montevideo.contracts} contratos, ${snapshot.barrios.length} barrios` +
        (previous ? ` (guardado: ${previous.period})` : " (primera foto)")
    );
    const behind = monthsBehind(snapshot.period, new Date());
    if (behind > LATE_AFTER_MONTHS) {
      console.warn(`[ine-rents] la planilla lleva ${behind} meses sin sumar uno: ver si el INE mudó los archivos`);
    }

    const reasons = refuseReasons(snapshot, previous);
    if (reasons.length) {
      console.error(`[ine-rents] no se pisa la foto anterior: ${reasons.join("; ")}`);
      process.exit(1);
    }
    if (dryRun) {
      console.log("[ine-rents] --dry-run: no se escribe nada");
      process.exit(0);
    }
    await saveIneRents(snapshot);
    console.log("[ine-rents] guardado");
    process.exit(0);
  } catch (err) {
    console.error("[ine-rents] falló, se conserva la foto anterior:", err);
    process.exit(1);
  }
}

void main();
