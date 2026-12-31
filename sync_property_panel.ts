// The owners' panel, rebuilt once a day (pm2 `currency-property-panel`, 14:51 UTC): for every flat and
// house on offer, what homes like it ask, how many weeks a rental may take, whose advert it is and
// where else it is published. It also keeps the register of homes for sale their portal took down.
// Reads only what other jobs harvested. docs/app/PROPERTY_PANEL.md.
//
//   --dry-run   reads and computes, prints the summary and the seconds of each stage, writes nothing.
import "./sentry_job";
import dotenv from "dotenv";
import "dotenv/config";
dotenv.config({ path: "app/.env", quiet: true });

import { appConnection, appDbConfigured } from "./classes/appdb";
import { loadBusinesses, placesByNode } from "./classes/propertypanel/businessStore";
import { loadAgencyLinks } from "./classes/propertypanel/linkStore";
import { buildPanel } from "./classes/propertypanel/rows";
import { dayOf, rentalSpells, saveVerdicts } from "./classes/propertypanel/spells";
import { loadPanelMarket, loadPanelMeta, panelRefusal, savePanel } from "./classes/propertypanel/store";
import { buildTimeModel } from "./classes/propertypanel/time";
import { recordSaleDepartures } from "./classes/propertysales/departures";
import { loadSeasonalListings } from "./classes/propertyyield/store";
import { fetchUsdUyuRate } from "./classes/rentals/rate";

const TAG = "[property-panel]";

async function main(): Promise<void> {
  // The app calls its own database MONGO_URI; the bridge of the root asks for APP_MONGO_URI.
  process.env.APP_MONGO_URI = process.env.APP_MONGO_URI || process.env.MONGO_URI;
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is missing: refusing to write another database");
  const dryRun = process.argv.includes("--dry-run"), now = new Date(), today = now.toISOString().slice(0, 10);
  let mark = Date.now();
  const lap = (stage: string, detail: unknown): void => {
    console.log(`${TAG} ${stage} (${((Date.now() - mark) / 1_000).toFixed(1)} s) ${JSON.stringify(detail)}`);
    mark = Date.now();
  };
  await appConnection().asPromise();
  // First, and on its own: the portals' answers it keeps are pruned elsewhere.
  lap("sale departures", await recordSaleDepartures({ today, dryRun }));

  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("no USD/UYU rate: keeping the last panel");
  const [market, spells, seasonal, previous, businesses, links] = await Promise.all([loadPanelMarket(now), rentalSpells(now), loadSeasonalListings(now.toISOString()), loadPanelMeta(), loadBusinesses(), loadAgencyLinks()]);
  lap("read", { adverts: market.adverts.length, rentals: market.rentals.length, sales: market.sales.length, spells: spells.spells.length, seasonal: seasonal.length });

  if (!dryRun) await saveVerdicts(spells.verdicts);
  lap("portal answers kept", spells.verdicts.length);

  const time = { ...buildTimeModel(spells.spells, spells.range, previous?.timeCheck), live: spells.live, spells: spells.spells, range: spells.range, today: dayOf(today), departures: Math.round(spells.spells.reduce((sum, row) => sum + row.gone, 0)) };
  const result = buildPanel({ now: now.toISOString(), usdUyu, ...market, seasonal, places: placesByNode(businesses), links, time });
  lap("built", { ...result.meta, zones: result.zones.length });

  const refusal = panelRefusal(result.meta, previous);
  if (refusal) throw new Error(`${refusal}: keeping the last panel`);
  if (!dryRun) lap("saved", await savePanel(result));
}

main().then(async () => { await appConnection().close(); process.exit(0); }).catch(async error => {
  console.error(`${TAG} ${error instanceof Error ? error.message : "failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
