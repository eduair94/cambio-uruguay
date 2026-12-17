// Escenarios del dólar (pm2 app `currency-scenarios`, 10:37 UTC ≈ 07:37 America/Montevideo:
// después de `currency-explain` (10:07), cuyas explicaciones de saltos usan las correcciones).
//
// Escribe en la base del APP (classes/appdb.ts) `scenarioforecasts` (un LIBRO: una fila por moneda
// y día, que se puntúa después), `scenarioevaluations` y `scenariometas`. Lo sirve
// /api/scenarios/<moneda> y lo dibuja el gráfico de /historico. Se niega a correr sin
// APP_MONGO_URI, como sync_predictions.ts: escribir el libro en la base equivocada lo partiría en
// silencio. `--dry-run` calcula e imprime sin escribir. Ver
// docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md.
import "./sentry_job";
import "dotenv/config";

import { appDbConfigured } from "./classes/appdb";
import { MongooseServer, withTimeout } from "./classes/database";
import { runScenarios } from "./classes/scenarios/refresh";

/** v1: sólo el dólar. El euro y el peso argentino necesitan su propia validación del modelo. */
const CURRENCIES = ["USD"];

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  // La serie del BCU se lee por la conexión por defecto (cambioInfo.ts); nada más la abre.
  try {
    await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  } catch (e: any) {
    console.error("[scenarios] cannot reach MongoDB — refusing to run silently:", e?.message || e);
    process.exit(1);
  }
  if (!appDbConfigured()) {
    console.error(
      "[scenarios] APP_MONGO_URI is not set — refusing to run (the forecast ledger lives in the app DB).",
    );
    process.exit(1);
  }

  let failed = 0;
  for (const currency of CURRENCIES) {
    try {
      const summary = await runScenarios(currency, { dryRun });
      console.log(`[scenarios] ${JSON.stringify(summary)}`);
    } catch (e) {
      failed++;
      console.error(`[scenarios] ${currency} failed`, e);
    }
  }
  process.exit(failed ? 1 : 0);
}

main().catch((e) => {
  console.error("[scenarios] fatal", e);
  process.exit(1);
});
