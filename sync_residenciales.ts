// Residenciales y hogares para personas mayores (pm2 `currency-residenciales`, los lunes) para
// /residenciales-para-adultos-mayores-uruguay: las tres listas oficiales del MSP y el MIDES unidas en una
// ficha por establecimiento (classes/residenciales/), en UN documento de la base del APP
// (`residencialessnapshots`).
//
// No pisa lo publicado si una lista no se pudo leer o vino corta (sale con 1): una lista cortada haría
// decir a la página que residenciales habilitados dejaron de estarlo.
// `--dry-run` lee y muestra sin escribir; `--json=<archivo>` guarda además el documento.
import "./sentry_job";
import "dotenv/config";

import { appConnection, appDbConfigured } from "./classes/appdb";
import { uyDay } from "./classes/armadores/build";
import { ResidencialesSnapshotModel } from "./classes/models/ResidencialesSnapshot";
import { barrioOf, lookUpBarrios } from "./classes/residenciales/barrio";
import { STATUS_ORDER, buildEntries, listsAreThin } from "./classes/residenciales/build";
import { OPEN_DATA_MONTH, readOfficialLists } from "./classes/residenciales/sources";
import { RESIDENCIALES_KEY, type ResidencialesSnapshot } from "./classes/residenciales/types";

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured() && !dryRun) {
    console.error("[residenciales] APP_MONGO_URI no está definida: el directorio vive en la base del app. No se corre.");
    process.exit(1);
  }
  const previous = appDbConfigured()
    ? await appConnection().asPromise().then(() => ResidencialesSnapshotModel.findOne({ key: RESIDENCIALES_KEY }).lean<ResidencialesSnapshot>().exec())
    : null;

  const now = new Date();
  const day = uyDay(now);
  const lists = await readOfficialLists();
  console.log(
    `[residenciales] habilitados ${lists.licensed.map(edition => `${edition.month}: ${edition.homes.length}`).join(", ")}; ` +
      `certificado social ${lists.social.length} (${lists.socialDate}); registro ${lists.registry.length}`
  );
  const thin = listsAreThin(lists, previous?.entries ?? []);
  if (thin) {
    console.error(`[residenciales] ${thin}; no se pisa lo publicado.`);
    process.exit(1);
  }

  const inMontevideo = buildEntries(lists, []).filter(entry => entry.department === "Montevideo" && entry.address);
  const { barrios, asked } = await lookUpBarrios(inMontevideo.map(entry => entry.address!), previous?.barrios ?? [], day, barrioOf());
  const entries = buildEntries(lists, barrios);
  const count = (status: string): number => entries.filter(entry => entry.status === status).length;
  console.log(`[residenciales] ${entries.length} fichas: ${STATUS_ORDER.map(status => `${status} ${count(status)}`).join(", ")}`);
  console.log(`[residenciales] barrio en ${barrios.filter(lookup => lookup.barrio).length} de ${barrios.length} direcciones de Montevideo (${asked} preguntadas hoy)`);

  const snapshot: ResidencialesSnapshot = {
    key: RESIDENCIALES_KEY,
    generatedAt: now.toISOString(),
    readAt: day,
    editions: { licensed: lists.licensed[0].month, licensedUrl: lists.licensedUrl, social: lists.socialDate, registry: OPEN_DATA_MONTH },
    entries,
    barrios,
  };
  if (dryRun) {
    const jsonOut = process.argv.find(arg => arg.startsWith("--json="))?.slice("--json=".length);
    if (jsonOut) (await import("fs")).writeFileSync(jsonOut, JSON.stringify(snapshot, null, 2));
    process.exit(0);
  }
  await ResidencialesSnapshotModel.updateOne({ key: RESIDENCIALES_KEY }, { $set: snapshot }, { upsert: true });
  console.log(`[residenciales] guardado ${snapshot.generatedAt}`);
  process.exit(0);
}

main().catch(error => {
  console.error("[residenciales] falló:", error instanceof Error ? error.message : error);
  process.exit(1);
});
