// Las tasas de préstamos personales (pm2 `currency-loans`, todos los días a las 08:51 UTC): relee a los
// prestamistas que toca y guarda sólo lo que está escrito en su propia página. Ver classes/loans/.
//
// Sale con 1 si había a quién preguntar y nadie contestó: ni la OMEN 15 ni el servicio del plan.
import "./sentry_job";
import "dotenv/config";

import { loadBcuRates } from "./classes/bcurates/store";
import { baselineTable, legalCaps } from "./classes/bcurates/table";
import { MongooseServer, withTimeout } from "./classes/database";
import { askReading, readLenderPage, refreshLoanRates } from "./classes/loans/refresh";
import { loadLoanRates, saveLoanRates } from "./classes/loans/store";

async function main(): Promise<number> {
  // classes/loans/store.ts usa la conexión por defecto de mongoose, que nadie más abre en este proceso.
  await withTimeout(MongooseServer.startConnectionPromise(), 15000);
  const table = (await loadBcuRates()) ?? baselineTable();
  const { due, answered, updated } = await refreshLoanRates(await loadLoanRates(), {
    ask: askReading,
    readPage: readLenderPage,
    save: saveLoanRates,
    caps: [table, table.upcoming ?? table].flatMap(legalCaps),
    now: () => new Date(),
    log: line => console.log(`[loans] ${line}`),
  });
  console.log(`[loans] ${updated} tasas comprobadas, ${answered} respuestas de ${due} prestamistas`);
  return due && !answered ? 1 : 0;
}

main()
  .catch(error => {
    console.error("[loans] la corrida falló, quedan las tasas anteriores:", error);
    return 1;
  })
  .then(code => process.exit(code));
