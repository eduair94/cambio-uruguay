// Salario real del INE (pm2 `currency-salario-real`, 12:27 y 21:27 UTC) para /salario-real-uruguay.
// El INE publica el índice una vez por mes en una fecha que no anuncia, a media tarde; leerlo dos
// veces por día cuesta dos planillas y deja la página al día el mismo día que sale. No usa ningún modelo de lenguaje.
// Nunca pisa lo guardado con una lectura que no pasó la validación. `--dry-run` no escribe.
import "./sentry_job";
import "dotenv/config";

import { MongooseServer, withTimeout } from "./classes/database";
import { refreshSalarioReal } from "./classes/salarioreal/refresh";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  try {
    await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  } catch (e: any) {
    console.error("[salario-real] cannot reach MongoDB — refusing to run silently:", e?.message || e);
    process.exit(1);
  }
  const r = await refreshSalarioReal({ dryRun });
  const s = r.snapshot;
  console.log(
    `[salario-real] ${s.latest}: real ${s.general.yoy} % interanual (privado ${s.privado.yoy}, público ${s.publico.yoy}), ` +
      `nominal ${s.nominalYoy} %, inflación implícita ${s.impliedInflation} % — ${r.saved ? "guardado" : dryRun ? "dry-run" : "NO guardado"}`
  );
  if (!r.saved && !dryRun) {
    console.error(`[salario-real] lectura rechazada, se conserva la anterior: ${r.reason}`);
    process.exit(1);
  }
  process.exit(0);
}

main().catch((e) => {
  console.error("[salario-real] sync failed", e);
  process.exit(1);
});
