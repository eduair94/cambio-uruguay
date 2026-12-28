// ¿Se siguen actualizando los datos que publica el sitio? (pm2 `currency-data-freshness`, 13:26 UTC todos los días).
//
// Mira la fecha de cada documento de classes/freshness/registry.ts y no escribe nada. Con uno pasado de su límite
// avisa por Telegram y sale con 1, así sentry_job abre el issue.
import "./sentry_job";
import "dotenv/config";
import mongoose from "mongoose";

import { appConnection } from "./classes/appdb";
import { loadBcuRates } from "./classes/bcurates/store";
import { MongooseServer, withTimeout } from "./classes/database";
import { stampProjection, staleDocuments, staleInside, staleLists, type ReadDoc } from "./classes/freshness/check";
import { WATCHED } from "./classes/freshness/registry";
import { loadLoanRates } from "./classes/loans/store";
import { mongoStore } from "./classes/negocios/store";
import { notifyAdmin } from "./classes/notify";

const read: ReadDoc = watched => {
  const { db, collection, key } = watched;
  const connection = db === "app" ? appConnection() : mongoose.connection;
  return connection.collection(collection).findOne(key ? { key } : {}, { projection: stampProjection(watched), sort: { updatedAt: -1 }, maxTimeMS: 20_000 });
};

async function main(): Promise<number> {
  await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  const now = new Date();
  const stale = [
    ...(await staleDocuments(WATCHED, read, now)),
    ...staleInside(await loadLoanRates(), await loadBcuRates(), now),
    ...(await mongoStore.dentalCheck().then(
      check => staleLists(check?.lists ?? [], now),
      error => [`listas de precios de dentista: no se pudo leer (${error instanceof Error ? error.message : error})`]
    )),
  ];
  for (const line of stale) console.warn(`[freshness] ${line}`);
  console.log(`[freshness] ${WATCHED.length} documentos revisados, ${stale.length} atrasados`);
  if (!stale.length) return 0;
  await notifyAdmin(["Datos sin actualizar en cambio-uruguay.com:", ...stale.map(line => `• ${line}`)].join("\n"));
  return 1;
}

main()
  .catch(error => {
    console.error("[freshness] la revisión falló:", error);
    return 1;
  })
  .then(code => process.exit(code));
