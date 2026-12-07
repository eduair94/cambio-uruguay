import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { harvestSeasonalInfoCasas } from "./classes/propertyyield/seasonalSource";
import { loadSeasonalReadMeta, saveSeasonalHarvest, seasonalHarvestRefusal } from "./classes/propertyyield/store";

// Weekly: InfoCasas temporary-rental adverts (summer prices by period) for the yield estimate of
// /venta-viviendas-uruguay. Read-only towards the portal; writes only the private seasonal
// collection. The opportunities job reads it on its next run. See docs/app/PROPERTY_YIELD.md.
async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const report = process.argv.find(arg => arg.startsWith("--report="))?.slice("--report=".length);
  const maxPages = Number(process.argv.find(arg => arg.startsWith("--pages="))?.slice("--pages=".length) || process.env.SEASONAL_RENTALS_PAGES || 1500);
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const harvest = await harvestSeasonalInfoCasas({
    maxPages,
    onProgress: (pages, listings) => { if (pages % 25 === 0) console.log(`[seasonal] ${pages} pages, ${listings} priced adverts`); },
  });
  if (report) fs.writeFileSync(report, JSON.stringify(harvest));
  console.log(JSON.stringify({ dryRun, readAt: harvest.readAt, listings: harvest.listings.length, coverage: harvest.coverage }));
  if (dryRun) {
    const refusal = appDbConfigured() ? seasonalHarvestRefusal(harvest, await loadSeasonalReadMeta()) : null;
    if (refusal) console.warn(`[seasonal] would refuse: ${refusal}`);
    return;
  }
  await saveSeasonalHarvest(harvest);
}

main().then(async () => {
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(0);
}).catch(async error => {
  console.error(`[seasonal] ${error instanceof Error ? error.message : "Seasonal refresh failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
