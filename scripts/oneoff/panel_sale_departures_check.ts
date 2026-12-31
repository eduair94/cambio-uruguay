// Sólo lee. Qué guardaría hoy el registro de bajas de viviendas en venta (classes/propertysales/departures.ts).
//   npm run panel_sale_departures_check
import "dotenv/config";
import dotenv from "dotenv";
dotenv.config({ path: "app/.env", quiet: true });
import { appConnection } from "../../classes/appdb";
import { recordSaleDepartures } from "../../classes/propertysales/departures";

async function main(): Promise<void> {
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  await appConnection().asPromise();
  const started = Date.now();
  console.log(JSON.stringify(await recordSaleDepartures({ today: new Date().toISOString().slice(0, 10), dryRun: true })), `${Date.now() - started} ms`);
}

main().then(() => process.exit(0)).catch(error => {
  console.error(error instanceof Error ? `${error.name} ${error.message.slice(0, 120)}` : "Error");
  process.exit(1);
});
