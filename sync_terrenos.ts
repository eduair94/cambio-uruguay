import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/rentals/rate";
import { draftLandCatalog, finishLandCatalog, pointsToAsk } from "./classes/terrenos/catalog";
import { askSoil, SOIL_FRESH_DAYS } from "./classes/terrenos/soil";
import { harvestCasaswebLand } from "./classes/terrenos/sources/casasweb";
import { harvestInfoCasasLand } from "./classes/terrenos/sources/infocasas";
import {
  harvestRefusal, loadHomeMarket, loadLandDocs, loadLandSoils, loadLandStates, mergeHarvest, publishLandCatalog, saveLandMerge, saveLandSoil, saveLandStates, sourceState,
} from "./classes/terrenos/store";
import type { LandHarvest, LandSource } from "./classes/terrenos/types";

// Lands for sale: /terrenos-en-venta-uruguay and /oportunidades-terrenos-uruguay. See docs/app/TERRENOS.md.
// One run a day reads both portals whole; the others, only the newest adverts. Every run analyses again.
const FULL_EVERY_HOURS = 20;
const SOIL_POINTS = 250;

async function main(): Promise<void> {
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const flag = (name: string) => process.argv.includes(`--${name}`);
  const value = (name: string) => process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);
  const dryRun = flag("dry-run"), started = Date.now(), problems: string[] = [];
  const lap = (what: string, detail: unknown = "") => console.log(`[terrenos] ${((Date.now() - started) / 1000).toFixed(0)} s ${what}`, detail);
  const usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) throw new Error("No USD/UYU reference; keeping the previous directory");
  await appConnection().asPromise();
  const states = await loadLandStates();
  let docs = await loadLandDocs();
  lap("stored adverts", docs.size);

  const readers: Record<LandSource, (mode: "full" | "light") => Promise<LandHarvest>> = {
    infocasas: mode => harvestInfoCasasLand({ mode }),
    casasweb: mode => harvestCasaswebLand({ mode, known: new Map([...docs.values()].filter(doc => doc.source === "casasweb").map(doc => [doc.id, doc.listing])) }),
  };
  if (!flag("analyze-only")) {
    // The two portals are different servers: neither waits for the other, and neither stops the other.
    const harvests = await Promise.all((Object.keys(readers) as LandSource[]).filter(key => process.env[`TERRENOS_${key.toUpperCase()}_ENABLED`] !== "0").map(async key => {
      const fullAt = Date.parse(states.get(key)?.fullAt ?? "");
      const mode = flag("full") || (!flag("light") && !(Date.now() - fullAt < FULL_EVERY_HOURS * 3_600_000)) ? "full" : "light";
      try { return await readers[key](mode); } catch (error) {
        problems.push(`${key}: ${error instanceof Error ? error.message : "falló la lectura"}`);
        return null;
      }
    }));
    for (const harvest of harvests) {
      if (!harvest) continue;
      const refusal = harvestRefusal(harvest, states.get(harvest.source) ?? null);
      lap(`${harvest.source} ${harvest.mode}`, { avisos: harvest.listings.length, paginas: harvest.pagesRequested, fallidas: harvest.failedPages, completa: harvest.complete, nota: harvest.note });
      if (refusal) { problems.push(refusal); continue; }
      const merge = mergeHarvest(docs, harvest);
      if (!dryRun) await saveLandMerge(merge, harvest.readAt);
      docs = merge.docs;
      states.set(harvest.source, sourceState(harvest, states.get(harvest.source) ?? null, harvest.listings.length));
      lap(`${harvest.source} merged`, { cambiados: merge.changed.length, iguales: merge.same.length, faltan: merge.missed.length, bajas: merge.retired.length });
    }
    if (!dryRun) await saveLandStates(states);
  }

  const now = new Date().toISOString();
  const market = await loadHomeMarket(now, usdUyu);
  const soils = await loadLandSoils(new Date(Date.now() - SOIL_FRESH_DAYS * 86_400_000).toISOString());
  lap("homes and soils", { suelos: soils.size });
  const stored = [...docs.values()].filter(doc => !doc.retiredAt);
  const draft = draftLandCatalog({ stored, market, now, usdUyu });
  let catalog = finishLandCatalog(draft, soils);
  lap("first catalogue", { avisos: catalog.meta.total, rechazados: catalog.meta.refused, oportunidades: catalog.meta.opportunities });
  if (!flag("no-soil")) {
    let failures = 0, asked = 0;
    for (const { key, lat, lng } of pointsToAsk(catalog.rows, soils, Number(value("soil") ?? SOIL_POINTS))) {
      if (failures >= 5) { problems.push("mapas oficiales: cinco puntos seguidos sin respuesta"); break; }
      const soil = await askSoil({ lat, lng }, now);
      if (!soil) { failures++; continue; }
      failures = 0; asked++;
      soils.set(key, soil);
      if (!dryRun) await saveLandSoil(key, soil);
    }
    if (asked) catalog = finishLandCatalog(draft, soils);
    lap("soil", { consultados: asked });
  }
  const report = value("report");
  if (report) fs.writeFileSync(report, JSON.stringify({ meta: { ...catalog.meta, sources: [...states.values()] }, rows: catalog.rows }));
  if (!dryRun) lap("published", await publishLandCatalog(catalog, states));
  lap("done", { dryRun, avisos: catalog.meta.total, oportunidades: catalog.meta.opportunities, zonas: catalog.meta.zones.length, problemas: problems });
  // A portal that did not answer keeps its previous adverts; the run says so and Sentry hears it only if both failed.
  if (problems.length >= 2) throw new Error(problems.join("; "));
}

main().then(async () => { await appConnection().close(); process.exit(0); }).catch(async error => {
  console.error(`[terrenos] ${error instanceof Error ? error.message : "Refresh failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
