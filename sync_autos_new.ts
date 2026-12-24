// Barrido diario de los autos 0 km de Mercado Libre (docs/app/AUTOS.md, «Autos 0 km»). Sólo lee y
// guarda: el catálogo público y el precio 0 km de cada usado los arma sync_autos.ts, que ya tiene el
// diccionario de versiones y corre cada hora.
import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { saveNewCarHarvest } from "./classes/autos/newStore";
import { harvestMercadoLibreCars } from "./classes/autos/sources/mercadolibre";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const harvest = await harvestMercadoLibreCars({
    condition: "new",
    mode: "full",
    maxRequests: Number(process.env.AUTOS_NEW_MAX_REQUESTS || 1_500),
    maxDurationMs: Number(process.env.AUTOS_NEW_MINUTES || 45) * 60_000,
    // De a uno y espaciado: el puente es de todos los jobs (ver CAR_HARVEST_RETRY).
    concurrency: 1,
    gapMs: Number(process.env.AUTOS_ML_GAP_MS || 1_500),
    onProgress: message => console.log(message.replace("[autos]", "[autos-0km]")),
  });
  console.log(`[autos-0km] ${harvest.listings.length} avisos de ${harvest.reportedTotal ?? "?"}, ${harvest.requests} lecturas, ${harvest.failedPages} páginas fallidas${harvest.note ? `, ${harvest.note}` : ""}`);
  const file = argument("save-harvest");
  if (file) fs.writeFileSync(file, JSON.stringify(harvest));
  if (!harvest.listings.length) throw new Error("no 0 km adverts were read; keeping what is stored");
  if (dryRun) return;
  const saved = await saveNewCarHarvest(harvest);
  console.log(`[autos-0km] guardados ${saved.upserted}, borrados ${saved.removed}${saved.meta.ok ? "" : ", corrida incompleta"}`);
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-0km] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
