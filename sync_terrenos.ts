import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/rentals/rate";
import { draftLandCatalog, finishLandCatalog, pointsToAsk } from "./classes/terrenos/catalog";
import { askSoil, SOIL_FRESH_DAYS } from "./classes/terrenos/soil";
import { readCasaswebLands } from "./classes/terrenos/sources/casasweb";
import { readInfoCasasLands } from "./classes/terrenos/sources/infocasas";
import {
  dueStreams, LAND_STREAMS, loadHomeMarket, loadLandDocs, loadLandSoils, loadLandStates, mergePart, prepareLandStore, publicMeta, publishLandCatalog, recordPart, saveLandMerge, saveLandSoil,
  saveLandStates,
} from "./classes/terrenos/store";
import type { LandPart, LandReadOptions, LandSource } from "./classes/terrenos/types";

// Lands for sale: /terrenos-en-venta-uruguay and /oportunidades-terrenos-uruguay. See docs/app/TERRENOS.md.
// Every list of both portals is read whole once a day; the other runs look only at the newest adverts. Each
// list is stored as soon as it is read. Every run analyses again.
const WHOLE_EVERY_HOURS = 20;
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

  const readers: Record<LandSource, (options: LandReadOptions) => AsyncGenerator<LandPart>> = {
    infocasas: readInfoCasasLands,
    casasweb: options => readCasaswebLands({ ...options, known: id => docs.get(id)?.listing }),
  };
  const portals = (Object.keys(readers) as LandSource[]).filter(key => process.env[`TERRENOS_${key.toUpperCase()}_ENABLED`] !== "0");
  // A portal that is switched off is not late.
  for (const key of states.keys()) if (!portals.includes(key)) states.delete(key);
  for (const key of portals) if (!states.has(key)) states.set(key, { key, since: new Date().toISOString(), streams: {} });
  let silent = 0;
  if (!flag("analyze-only") && portals.length) {
    if (!dryRun) { await prepareLandStore(new Date().toISOString()); await saveLandStates(states); }
    // The two portals are different servers: neither waits for the other, and neither stops the other.
    await Promise.all(portals.map(async key => {
      const whole = flag("full") ? LAND_STREAMS[key] : flag("light") ? [] : dueStreams(states.get(key)!, Date.now(), WHOLE_EVERY_HOURS);
      const sum = { listas: whole.length, enteras: 0, paginas: 0, fallidas: 0, avisos: 0, cambiados: 0, faltan: 0, bajas: 0, porLeer: 0 }, notes = new Set<string>();
      try {
        for await (const part of readers[key]({ whole, newest: true })) {
          // No `await` between reading `docs` and replacing it: the other portal does the same.
          const merge = mergePart(docs, part);
          docs = merge.docs;
          if (!dryRun) await saveLandMerge(merge, part.readAt);
          // Only now: a list that could not be stored is still due.
          states.set(key, recordPart(states.get(key)!, part, merge.whole, whole.includes(part.stream)));
          if (!dryRun) await saveLandStates(states);
          sum.enteras += Number(merge.whole); sum.paginas += part.pages; sum.fallidas += part.failed; sum.avisos += part.listings.length;
          sum.cambiados += merge.changed.length; sum.faltan += merge.missed.length; sum.bajas += merge.retired.length; sum.porLeer += part.pending;
          if (part.note) notes.add(part.note);
          if (part.whole && !merge.whole) notes.add(`${part.stream}: ${part.seen} avisos, muchos menos que los guardados`);
        }
      } catch (error) { notes.add(error instanceof Error ? error.message : "falló la lectura"); }
      if (!sum.avisos) silent++;
      if (notes.size) problems.push(`${key}: ${[...notes].join(", ")}`);
      lap(key, sum);
    }));
    // The two portals write the same document, and the last write to arrive may not be the last one sent.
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
  if (report) fs.writeFileSync(report, JSON.stringify({ meta: publicMeta(catalog.meta, states), rows: catalog.rows }));
  if (!dryRun) lap("published", await publishLandCatalog(catalog, states));
  lap("done", { dryRun, avisos: catalog.meta.total, oportunidades: catalog.meta.opportunities, zonas: catalog.meta.zones.length, problemas: problems });
  // What was not read today keeps its previous adverts and is the next run's; classes/freshness says when that lasts
  // for days. A run fails only when no portal gave a single advert.
  if (silent && silent === portals.length) throw new Error(problems.join("; ") || "Ningún portal contestó");
}

main().then(async () => { await appConnection().close(); process.exit(0); }).catch(async error => {
  console.error(`[terrenos] ${error instanceof Error ? error.message : "Refresh failed"}`);
  if (appDbConfigured()) await appConnection().close().catch(() => {});
  process.exit(1);
});
