// `/computadoras-usadas-uruguay` y `/precios-componentes-pc-uruguay`: las computadoras y piezas
// usadas de Facebook Marketplace y Mercado Libre, cada una con lo que cuesta armarla hoy pieza por
// pieza (ver docs/app/COMPUTADORAS.md).
//
// Diaria (`currency-computadoras`): todas las búsquedas de Marketplace, los usados de ML, las piezas
// nuevas de ML y de nueve tiendas uruguayas, fichas de Facebook con presupuesto, y publicación.
// Horaria (`--fast`, `currency-computadoras-hourly`): un tramo rotativo de búsquedas de Marketplace
// por más nuevas, fichas, y republicación sobre lo guardado. Sólo si no queda ninguna oferta nueva
// vigente lee ella las piezas nuevas. La horaria nunca retira por ausencia:
// un aviso sale cuando no se lo vio en `COMPUTER_FRESH_DAYS` días.
//
// `--dry-run` no escribe; `--json=<archivo>` además deja `{ meta, items, parts }` para mirar la
// página en dev (`COMPUTADORAS_PREVIEW_FILE`). Sin `APP_MONGO_URI`, `--dry-run` corre en memoria.
import "./sentry_job";
import "dotenv/config";
import { mkdirSync, readFileSync, rmSync, writeFileSync } from "fs";
import { tmpdir } from "os";
import { dirname, join } from "path";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { fetchUsdUyuRate } from "./classes/chairs/catalog";
import { previousUsdUyu } from "./classes/autos/rateFallback";
import { buildPartsAnalysis } from "./classes/computadoras/analysis";
import { buildGrid } from "./classes/computadoras/builds";
import { HOLD_MAX_UYU, buildComputerCatalog, notebookRefKey, readListings, usageOf, usedPartObservations, type ReadListing } from "./classes/computadoras/catalog";
import { buildComparableGroups } from "./classes/computadoras/comparables";
import { withPricing } from "./classes/computadoras/offerPricing";
import { MODEL_PHOTOS_ID, refreshModelPhotos, type ModelPhotoBook } from "./classes/computadoras/modelPhotos";
import { hasFreshNewOffers, mergeOffers, offerInputFromMl, offerInputFromStore, readOffers, usedOffersFrom } from "./classes/computadoras/offers";
import { buildPartTable } from "./classes/computadoras/parts";
import { loadPhotoReads } from "./classes/computadoras/photos/store";
import { buildPresets } from "./classes/computadoras/presets";
import { buildNotebookReport } from "./classes/computadoras/report";
import { facebookDetailFromTexts, facebookDetailTargets, facebookRaw, facebookSearches } from "./classes/computadoras/sources/facebook";
import { ML_NEW_SCANS, ML_USED_SCANS, modelScans, runMlScans } from "./classes/computadoras/sources/mercadolibre";
import { harvestPartStores } from "./classes/computadoras/sources/stores";
import { readComputerSpecs } from "./classes/computadoras/specs";
import { keepWanted, wantedCopies } from "./classes/closedlistings/snapshots";
import { readClosedNow } from "./classes/closedlistings/sources";
import { stampCopies } from "./classes/closedlistings/stamp";
import { countPublished, loadFacebookDetails, loadMeta, loadOpportunityCandidates, loadPartOffers, loadParts, loadRawBySlug, loadRawListings, pruneRawListings, publish, publishPartOffers, saveFacebookDetails, saveMeta, saveRawListings } from "./classes/computadoras/store";
import { median, round } from "./classes/computadoras/text";
import { BUILD_GRID_ID, COMPUTER_FRESH_DAYS, COMPUTER_META_ID, PARTS_ANALYSIS_ID, isMachineKind, type BuildGrid, type ComparableGroup, type ComputerCatalogRow, type ComputerMeta, type ComputerPhotoRead, type FacebookComputerDetail, type PartObservation, type PartOffer, type PartRow, type PartsAnalysis, type Preset, type NotebookReport, type RawComputerListing, type SourceRun, NOTEBOOK_REPORT_ID } from "./classes/computadoras/types";
import { FB_ITEM_URL, FacebookSessionError, connectFacebookBrowser, readFacebookPageTexts, sleep } from "./classes/facebook/browser";
import { FACEBOOK_SESSION_PAUSE_HOURS, acquireFacebookSeat, facebookAnySessionOk, pauseFacebookInstance } from "./classes/facebook/instances";
import { facebookItemFromTexts, facebookItemState } from "./classes/facebook/item";
import { recordFacebookDates } from "./classes/fbphotos/dates";
import { dropUnavailableFacebook, loadFacebookUnavailable, recordFacebookAvailability } from "./classes/fbphotos/unavailable";
import { readMarketplaceSearches } from "./classes/facebook/search";

const number = (name: string, fallback: number): number => {
  const raw = Number(process.env[name]);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
};
const dayOf = (date: Date): string => date.toISOString().slice(0, 10);
const daysBefore = (date: Date, days: number): string => dayOf(new Date(date.getTime() - days * 86_400_000));
const REFS_ID = "uy-computadoras-refs";
const REFUSAL_ID = "uy-computadoras-refusal";

/**
 * La diaria tarda más de una hora (Marketplace, fichas, ML, nueve tiendas) y la horaria arranca
 * igual a los :03: sin candado las dos publicarían a la vez. La horaria se saltea si la diaria está
 * corriendo; la diaria espera hasta 20 minutos a que termine una horaria. Un candado de un proceso
 * muerto se toma.
 */
async function takeRunLock(fast: boolean): Promise<(() => void) | null> {
  const dir = join(tmpdir(), "cambio-computadoras.lock");
  const deadline = Date.now() + (fast ? 0 : 20 * 60_000);
  for (;;) {
    try {
      mkdirSync(dir);
      writeFileSync(join(dir, "pid"), String(process.pid));
      return () => rmSync(dir, { recursive: true, force: true });
    } catch {
      const pid = Number((() => { try { return readFileSync(join(dir, "pid"), "utf8"); } catch { return "0"; } })());
      let alive = false;
      try { alive = pid > 0 && process.kill(pid, 0); } catch { alive = false; }
      if (!alive) { rmSync(dir, { recursive: true, force: true }); continue; }
      if (Date.now() >= deadline) return null;
      await sleep(30_000);
    }
  }
}

/** La notebook nueva de referencia por procesador (y línea en Mac), con el día en que se leyó. */
interface Refs {
  notebooks: Record<string, { label: string; medianUsd: number; n: number; day?: string }>;
}

/** Una referencia nueva vale dos semanas: después se vuelve a buscar. */
const REF_MAX_AGE_DAYS = 14;
/** Cuántas filas de avisos cerrados arma cada corrida: la primera vez hay unas 800 esperando. */
const CLOSED_COPIES_MAX = 1_000;

async function readFacebook(fast: boolean, day: string, sources: SourceRun[]): Promise<RawComputerListing[] | null> {
  if (process.env.COMPUTADORAS_FB_ENABLED === "0") return null;
  const read = await readMarketplaceSearches({
    owner: fast ? "currency-computadoras-hourly" : "currency-computadoras",
    searches: facebookSearches({ fast, rotation: new Date().getUTCHours() }),
    maxScrolls: fast ? 4 : 12,
    stagnantRounds: 3,
    // La diaria: 33 listas tardaron 15 min el 19/12/2026, y desde ese día suma 22 de las capitales
    // del interior (FB_INTERIOR_QUERIES), a ~30 s cada una.
    maxDurationMs: number(fast ? "COMPUTADORAS_FB_FAST_MINUTES" : "COMPUTADORAS_FB_MINUTES", fast ? 7 : 40) * 60_000,
    gapMs: 6_000,
    lockWaitMs: (fast ? 8 : 20) * 60_000,
    stallFloor: 20,
    stopOnStalls: false,
  });
  if (read.busy || read.sessionLost || read.unreachable || !read.lists) {
    sources.push({ id: "facebook", label: "Facebook Marketplace", ok: false, note: read.note ?? "sin lecturas", lastOkAt: null });
    console.log(`[computadoras] facebook: ${read.note ?? "sin lecturas"}; se conservan los avisos anteriores`);
    return null;
  }
  const rows = read.cards.map((card) => facebookRaw(card, day)).filter((row): row is RawComputerListing => !!row);
  const note = `${rows.length} tarjetas en ${read.lists} listas (${read.exhausted} hasta el final, ${read.stalled} frenadas)`;
  sources.push({ id: "facebook", label: "Facebook Marketplace", ok: true, note, lastOkAt: new Date().toISOString() });
  console.log(`[computadoras] facebook: ${note}`);
  return rows;
}

/** `record`: whether the state each page shows is written to `fbitemphotos` (never in a dry run: it is production). */
async function readFacebookDetails(targets: readonly RawComputerListing[], fast: boolean, record: boolean): Promise<FacebookComputerDetail[]> {
  if (!targets.length || process.env.COMPUTADORAS_FB_ENABLED === "0" || !(await facebookAnySessionOk())) return [];
  const seat = await acquireFacebookSeat(fast ? "currency-computadoras-hourly-fichas" : "currency-computadoras-fichas", 8 * 60_000);
  if (!seat) return [];
  const release = seat.release;
  const rows: FacebookComputerDetail[] = [];
  // 40 fichas por hora y 60 en la diaria (como `currency-rentals-detail`, 60 por hora): con miles de
  // avisos de Marketplace, 20 por hora tardaban días en llegar a los que esperan su ficha.
  const deadline = Date.now() + number("COMPUTADORAS_FB_DETAIL_MINUTES", fast ? 11 : 16) * 60_000;
  try {
    const browser = await connectFacebookBrowser(seat.instance?.cdpUrl);
    try {
      for (const target of targets) {
        if (Date.now() >= deadline) break;
        const texts = await readFacebookPageTexts(browser, FB_ITEM_URL(target.sourceId));
        const readAt = new Date().toISOString();
        rows.push(facebookDetailFromTexts(target.sourceId, texts, readAt));
        // The same page says which of the four states the item is in: the directories hide it by that.
        const state = facebookItemState(facebookItemFromTexts(target.sourceId, texts, readAt));
        if (record && state) await recordFacebookAvailability(target.sourceId, state, "page", readAt);
        await sleep(number("COMPUTADORAS_FB_DETAIL_GAP_MS", 6_000));
      }
    } catch (error) {
      // A lost session stops every reader of it, not only this one.
      if (error instanceof FacebookSessionError) pauseFacebookInstance(seat.instance, FACEBOOK_SESSION_PAUSE_HOURS, error.reason);
      else console.warn(`[computadoras] fichas: ${String((error as Error)?.name || "Error")}`);
    } finally {
      browser.disconnect();
    }
  } catch (error) {
    console.warn(`[computadoras] fichas: navegador inaccesible (${String((error as Error)?.name || "Error")})`);
  } finally {
    release();
  }
  console.log(`[computadoras] fichas de Facebook: ${rows.length} leídas, ${rows.filter((row) => row.description).length} con descripción`);
  return rows;
}

/** La notebook nueva con el mismo procesador: mediana de ML con ≥ 3 ofertas de ≥ 2 vendedores. */
function notebookRefsFrom(rows: readonly RawComputerListing[], usdUyu: number, day: string): Refs["notebooks"] {
  const groups = new Map<string, { label: string; prices: number[]; sellers: Set<string> }>();
  for (const row of rows) {
    if (row.category !== "MLU1652" || !/^nuevo$/i.test(row.condition ?? "")) continue;
    const specs = readComputerSpecs({ title: row.title, mlCategory: row.category });
    if (specs.kind !== "notebook" || !specs.cpu?.slug) continue;
    const key = notebookRefKey(specs.cpu.slug, specs.line);
    const group = groups.get(key) ?? { label: `${specs.line && /^macbook-(air|pro)$/.test(specs.line) ? specs.lineLabel : "Notebook"} nueva con ${specs.cpu.label}`, prices: [], sellers: new Set<string>() };
    group.prices.push(row.currency === "USD" ? row.price : row.price / usdUyu);
    group.sellers.add(row.sellerId ?? row.slug);
    groups.set(key, group);
  }
  const out: Refs["notebooks"] = {};
  for (const [key, group] of groups) {
    if (group.prices.length >= 3 && group.sellers.size >= 2) out[key] = { label: group.label, medianUsd: round(median(group.prices)), n: group.prices.length, day };
  }
  return out;
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const fast = process.argv.includes("--fast");
  const jsonOut = process.argv.find((arg) => arg.startsWith("--json="))?.slice("--json=".length);
  const replayFile = process.argv.find((arg) => arg.startsWith("--replay="))?.slice("--replay=".length);
  if (replayFile) {
    replay(replayFile, jsonOut);
    process.exit(0);
  }
  const db = appDbConfigured();
  if (!db && !dryRun) {
    console.error("[computadoras] APP_MONGO_URI no está definida: el directorio vive en la base del app. No se corre.");
    process.exit(1);
  }
  const release = dryRun ? () => undefined : await takeRunLock(fast);
  if (!release) {
    console.log(`[computadoras] ${fast ? "la diaria está corriendo: la horaria se saltea" : "una horaria no soltó el candado en 20 minutos"}`);
    process.exit(fast ? 0 : 1);
  }
  process.on("exit", () => release());
  if (db) await appConnection().asPromise();
  const now = new Date();
  const day = dayOf(now);
  const previousMeta = db ? await loadMeta<ComputerMeta>(COMPUTER_META_ID) : null;
  let usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0)) {
    // La API de cotizaciones no contestó: la cotización de la última publicación, si es reciente
    // (la misma regla que autos, `classes/autos/rateFallback.ts`). Sin esto la horaria salía con 1
    // cada vez que la API tardaba (CAMBIO-URUGUAY-BACKEND-22, seis veces entre el 24/11 y el 1/12).
    const previous = previousUsdUyu(previousMeta, now);
    if (previous) {
      console.warn(`[computadoras] sin cotización en vivo; se usa la de la última publicación: ${previous.rate} (${previous.at})`);
      usdUyu = previous.rate;
    }
  }
  if (!(usdUyu > 0)) {
    console.error("[computadoras] sin cotización del dólar: no se puede convertir ningún precio. No se corre.");
    process.exit(1);
  }
  const sources: SourceRun[] = [];

  // 1. Lo que hay hoy.
  const facebook = await readFacebook(fast, day, sources);
  let mlRows: RawComputerListing[] = [];
  if (!fast) {
    const used = await runMlScans(ML_USED_SCANS, day, { deadlineAt: Date.now() + 20 * 60_000 });
    mlRows = used.rows;
    const note = used.dead ? "el puente no contestó" : `${used.rows.length} avisos en ${used.pages} páginas (${used.failed} fallidas)`;
    sources.push({ id: "mercadolibre", label: "Mercado Libre", ok: !used.dead, note, lastOkAt: used.dead ? null : new Date().toISOString() });
    console.log(`[computadoras] mercadolibre usados: ${note}`);
  }
  const seenToday = [...(facebook ?? []), ...mlRows];
  if (db && !dryRun) await saveRawListings(seenToday);

  // 2. La ventana: 30 días para los precios usados, `COMPUTER_FRESH_DAYS` para lo que se publica.
  const window = db ? await loadRawListings(daysBefore(now, 30)) : seenToday;
  const byslug = new Map(window.map((row) => [row.slug, row]));
  if (dryRun) for (const row of seenToday) byslug.set(row.slug, { ...(byslug.get(row.slug) ?? row), ...row, firstSeen: byslug.get(row.slug)?.firstSeen ?? row.firstSeen });
  const raws = [...byslug.values()];
  const freshCut = daysBefore(now, COMPUTER_FRESH_DAYS);
  const fresh = raws.filter((row) => row.lastSeen >= freshCut);

  // 3. Fichas de Facebook.
  const fbIds = raws.filter((row) => row.source === "facebook").map((row) => row.sourceId);
  const details = db ? await loadFacebookDetails(fbIds) : new Map<string, FacebookComputerDetail>();
  // Primero la ficha de los avisos de Facebook que serían oportunidad si la tuvieran: sin ficha no
  // entran a la lista, y es donde el vendedor dice lo que falla.
  const priority = db ? await loadOpportunityCandidates() : new Set<string>();
  // …y la de las máquinas con precio dudoso, que no se publican hasta leerla (`waitsForDetail`).
  for (const raw of fresh) {
    if (raw.source !== "facebook" || raw.price > HOLD_MAX_UYU || raw.price <= 1 || details.has(raw.sourceId)) continue;
    const specs = readComputerSpecs({ title: raw.title });
    if (isMachineKind(specs.kind) && !specs.faults.length) priority.add(raw.sourceId);
  }
  const targets = facebookDetailTargets(fresh, details, now, number(fast ? "COMPUTADORAS_FB_DETAIL_FAST_MAX" : "COMPUTADORAS_FB_DETAIL_MAX", fast ? 40 : 60), priority);
  const readDetails = await readFacebookDetails(targets, fast, db && !dryRun);
  for (const detail of readDetails) details.set(detail.id, detail);
  if (db && !dryRun) await saveFacebookDetails(readDetails);
  // La ficha dice cuándo se publicó el aviso: queda en el registro común. Las guardadas de corridas
  // anteriores sólo completan lo que falta.
  if (!dryRun) {
    await recordFacebookDates(readDetails);
    await recordFacebookDates([...details.values()], { stored: true });
  }

  // Lo que `currency-computadoras-photos` leyó en las fotos de los avisos. Si la colección no
  // contesta, la corrida sigue con el texto solo: un dato de menos no es una corrida de menos.
  const photoReads: ReadonlyMap<string, ComputerPhotoRead> = db
    ? await loadPhotoReads().catch((error) => {
        console.warn(`[computadoras] sin lecturas de fotos: ${String((error as Error)?.name || "Error")}`);
        return new Map<string, ComputerPhotoRead>();
      })
    : new Map<string, ComputerPhotoRead>();
  const readWindow = readListings(raws, details, photoReads);
  const readFresh = readWindow.filter(({ raw }) => raw.lastSeen >= freshCut);
  const usage = usageOf(readFresh);

  // 4. Piezas nuevas (la diaria): ML por categoría, los modelos del directorio y las tiendas.
  const previousParts = db ? await loadParts() : [];
  const previousRefs = db ? await loadMeta<Refs>(REFS_ID) : null;
  let newObservations: PartObservation[] = [];
  let newOk = false;
  // Las ofertas, una por una: la horaria trabaja con las que guardó la diaria.
  const storedOffers = db ? await loadPartOffers() : [];
  // Sin ninguna oferta nueva vigente (recién estrenada la colección, o diarias caídas hasta que
  // vencieron) no hay con qué armar una PC: la horaria no espera a la próxima diaria.
  const readsNewParts = !fast || (db && !hasFreshNewOffers(storedOffers, now));
  const todayOffers: PartOffer[] = [];
  const okSellers = new Set<string>();
  // Las referencias guardadas valen mientras sean recientes: una de hace un mes es otro precio.
  const refCut = daysBefore(now, REF_MAX_AGE_DAYS);
  let notebookRefs: Refs["notebooks"] = Object.fromEntries(Object.entries(previousRefs?.notebooks ?? {}).filter(([, ref]) => (ref.day ?? "") >= refCut));
  if (readsNewParts) {
    const priced = new Set(previousParts.filter((row) => row.new).map((row) => row.slug));
    const wanted = [...usage.entries()]
      .filter(([slug]) => /^(cpu|gpu):/.test(slug) && !priced.has(slug))
      .sort((a, b) => b[1] - a[1])
      .slice(0, number("COMPUTADORAS_MODEL_QUERIES", 30));
    const labelOf = new Map<string, string>();
    for (const { specs } of readFresh) {
      if (specs.cpu?.slug) labelOf.set(specs.cpu.slug, specs.cpu.label.replace(/^(Intel|AMD|Apple)\s/, ""));
      if (specs.gpu?.slug) labelOf.set(specs.gpu.slug, specs.gpu.model ?? specs.gpu.label);
      if (specs.gpu?.baseSlug) labelOf.set(specs.gpu.baseSlug, specs.gpu.model ?? specs.gpu.label);
    }
    const notebookCpus = [...new Set(readFresh.filter(({ specs }) => specs.kind === "notebook" && specs.cpu?.slug).map(({ specs }) => specs.cpu!.slug!))]
      .filter((slug) => !Object.keys(notebookRefs).some((key) => key.endsWith(slug)))
      .slice(0, number("COMPUTADORAS_NOTEBOOK_QUERIES", 15));
    const scans = [
      ...ML_NEW_SCANS,
      ...modelScans([
        ...wanted.map(([slug]) => ({ role: slug.startsWith("cpu:") ? ("cpu" as const) : ("gpu" as const), query: labelOf.get(slug) ?? slug.split(":")[1]!.replace(/-/g, " ") })),
        ...notebookCpus.map((slug) => ({ role: "notebook" as const, query: `notebook ${labelOf.get(slug) ?? slug.split(":")[1]!.replace(/-/g, " ")}` })),
      ]),
    ];
    const ml = await runMlScans(scans, day, { deadlineAt: Date.now() + 25 * 60_000 });
    const mlNew = ml.rows.filter((row) => /^nuevo$/i.test(row.condition ?? ""));
    const mlOffers = readOffers(mlNew.map(offerInputFromMl), usdUyu);
    newObservations = mlOffers.observations;
    todayOffers.push(...mlOffers.offers);
    notebookRefs = { ...notebookRefs, ...notebookRefsFrom(mlNew, usdUyu, day) };
    console.log(`[computadoras] mercadolibre nuevos: ${mlNew.length} ofertas en ${ml.pages} páginas → ${newObservations.length} piezas identificadas`);
    sources.push({ id: "mercadolibre-nuevos", label: "Mercado Libre (piezas nuevas)", ok: !ml.dead, note: `${newObservations.length} piezas identificadas de ${mlNew.length} ofertas`, lastOkAt: ml.dead ? null : new Date().toISOString() });

    if (process.env.COMPUTADORAS_STORES_ENABLED !== "0") {
      const stores = await harvestPartStores();
      const storeOffers = readOffers(stores.listings.map((listing) => offerInputFromStore(listing, day)), usdUyu);
      newObservations.push(...storeOffers.observations);
      todayOffers.push(...storeOffers.offers);
      for (const run of stores.runs) if (run.ok) okSellers.add(`store:${run.key}`);
      for (const run of stores.runs) console.log(`[computadoras] tienda ${run.key}: ${run.ok ? "ok" : "falló"} ${run.listings} productos · ${run.note}`);
      const okStores = stores.runs.filter((run) => run.ok).length;
      sources.push({ id: "tiendas", label: "Tiendas de informática", ok: okStores > 0, note: `${okStores} de ${stores.runs.length} tiendas leídas, ${storeOffers.offers.length} piezas identificadas`, lastOkAt: okStores ? new Date().toISOString() : null });
    }
    newOk = !ml.dead || newObservations.length > 0;
  }

  const offers = mergeOffers(todayOffers, storedOffers, { okSellers, now });

  const dumpFile = process.argv.find((arg) => arg.startsWith("--dump="))?.slice("--dump=".length);
  if (dumpFile) {
    const dump: Dump = { at: now.toISOString(), offers, usdUyu, raws, details: [...details.values()], photoReads: [...photoReads.values()], newObservations, newOk, notebookRefs, previousParts, sources, previousMeta };
    mkdirSync(dirname(dumpFile), { recursive: true });
    writeFileSync(dumpFile, JSON.stringify(dump));
    console.log(`[computadoras] lo leído quedó en ${dumpFile} (--replay=${dumpFile} lo rearma sin fuentes)`);
  }
  // Sold, reserved or paused on Facebook (classes/fbphotos/unavailable.ts): read once, after the
  // fichas of this run were recorded, so what they just saw already counts.
  const unavailable = db ? await loadFacebookUnavailable() : new Map<string, unknown>();
  const { rows, parts, comparables, meta, presets, report, partOffers, builds, analysis } = assemble({ now, fast, offers, usdUyu, raws, details, photoReads, newObservations, newOk, notebookRefs, previousParts, sources, previousMeta, unavailable });
  console.log(`[computadoras] ${JSON.stringify(meta.counts)} · piezas con precio ${meta.partsPriced} · dólar ${meta.usdUyu}`);
  for (const preset of presets) console.log(`[computadoras] ${preset.label}: ${preset.totalUsd ? `US$ ${preset.totalUsd}` : `falta ${preset.missing.join(", ")}`}`);

  if (jsonOut) {
    mkdirSync(dirname(jsonOut), { recursive: true });
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows, parts, comparables, notebookReport: report, partOffers, builds, analysis }, null, 1));
    console.log(`[computadoras] vista previa en ${jsonOut}`);
  }
  if (dryRun) process.exit(0);

  // 6. Guarda de corrida flaca: no se pisa un catálogo bueno con uno que perdió más de la mitad.
  const published = await countPublished();
  if (published >= 50 && rows.length < published * 0.4) {
    const reason = `la corrida publicaría ${rows.length} avisos contra ${published} publicados (menos del 40 %)`;
    console.error(`[computadoras] ${reason}; no se pisa el catálogo.`);
    await saveMeta(REFUSAL_ID, { reason, at: now.toISOString() }, now.toISOString());
    process.exit(1);
  }
  await publish(rows, parts, comparables, meta);
  // Next to the publication: until its copy is made, the page of what has just sold answers 404.
  try {
    const copiedAt = new Date();
    const sold = await readClosedNow("computadoras", copiedAt);
    const wanted = await wantedCopies("computadoras", CLOSED_COPIES_MAX, sold);
    if (wanted.length) {
      const closed = await loadRawBySlug(wanted);
      const own = await loadFacebookDetails(closed.filter((raw) => raw.source === "facebook").map((raw) => raw.sourceId));
      const closedRows = closedComputerRows({ closed, details: own, photoReads, live: readFresh, parts, notebookRefs, usdUyu });
      console.log(`[computadoras] copias de cerradas ${JSON.stringify(await keepWanted("computadoras", wanted, closedRows, copiedAt))}, ${await stampCopies("computadoras", wanted, sold, copiedAt)} selladas`);
    }
  } catch (error) {
    console.error("[computadoras] no se pudieron copiar las cerradas; se reintenta en la próxima corrida:", error);
  }
  // El informe de notebooks sale del mismo catálogo; sin muestra (primeras corridas) se conserva el anterior.
  if (report) await saveMeta(NOTEBOOK_REPORT_ID, report, now.toISOString());
  // Sin ofertas nuevas (ni Mercado Libre ni las tiendas contestaron) no hay con qué armar: se espera.
  if (partOffers.some((offer) => offer.condition === "new")) {
    await publishPartOffers(partOffers, async () => {
      await saveMeta(BUILD_GRID_ID, builds, now.toISOString());
      await saveMeta(PARTS_ANALYSIS_ID, analysis, now.toISOString());
    });
  }
  // Un modelo con sólo fotos de Marketplace lleva además una de producto. Sin ella, la página igual sale.
  try {
    const { book, found, missed } = await refreshModelPhotos(await loadMeta<ModelPhotoBook>(MODEL_PHOTOS_ID), partOffers, day, { search: !fast, deadlineAt: Date.now() + 6 * 60_000 });
    await saveMeta(MODEL_PHOTOS_ID, book, now.toISOString());
    console.log(`[computadoras] fotos de producto: ${Object.keys(book.photos).length} piezas, ${found} encontradas y ${missed} sin suerte en esta corrida`);
  } catch (error) {
    console.warn(`[computadoras] fotos de producto: ${String((error as Error)?.name || "Error")}; se reintenta en la próxima corrida`);
  }
  if (readsNewParts) await saveMeta(REFS_ID, { notebooks: notebookRefs } satisfies Refs, now.toISOString());
  if (!fast) {
    const pruned = await pruneRawListings(daysBefore(now, 60));
    if (pruned) console.log(`[computadoras] ${pruned} avisos de hace más de 60 días borrados de lo crudo`);
  }
  console.log(`[computadoras] publicado ${now.toISOString()}`);
  process.exit(0);
}

/** Lo leído de todas las fuentes en una corrida: `--dump` lo guarda y `--replay` lo rearma. */
interface Dump {
  at: string;
  usdUyu: number;
  raws: RawComputerListing[];
  details: FacebookComputerDetail[];
  /** Lo leído en las fotos (`computerphotospecs`); ausente en un volcado anterior al 18/12/2026. */
  photoReads?: ComputerPhotoRead[];
  newObservations: PartObservation[];
  /** Las ofertas de tiendas y de ML; ausente en un volcado anterior al 23/12/2026. */
  offers?: PartOffer[];
  newOk: boolean;
  notebookRefs: Refs["notebooks"];
  previousParts: PartRow[];
  sources: SourceRun[];
  previousMeta: ComputerMeta | null;
}

interface AssembleInput extends Omit<Dump, "at" | "details" | "photoReads"> {
  now: Date;
  fast: boolean;
  details: ReadonlyMap<string, FacebookComputerDetail>;
  photoReads?: ReadonlyMap<string, ComputerPhotoRead>;
  /** Facebook items not on offer, by id (`loadFacebookUnavailable`): they are not published. */
  unavailable: ReadonlyMap<string, unknown>;
}

/** La tabla, el catálogo, las PCs tipo y la corrida, de lo leído. Sin red ni base. */
export function assemble(input: AssembleInput): { rows: ComputerCatalogRow[]; parts: PartRow[]; comparables: ComparableGroup[]; meta: ComputerMeta; presets: Preset[]; report: NotebookReport | null; partOffers: PartOffer[]; builds: BuildGrid; analysis: PartsAnalysis } {
  const { now, usdUyu, sources, previousMeta } = input;
  const freshCut = daysBefore(now, COMPUTER_FRESH_DAYS);
  const readWindow = readListings(input.raws, input.details, input.photoReads);
  // Only what is published leaves: a sold machine's price still was a price, so the 30-day window
  // of used-part observations keeps it.
  const available = dropUnavailableFacebook(
    readWindow.filter(({ raw }) => raw.lastSeen >= freshCut),
    input.unavailable,
    ({ raw }) => (raw.source === "facebook" ? raw.sourceId : null)
  );
  if (available.dropped) console.log(`[computadoras] facebook no disponibles fuera: ${available.dropped}`);
  const readFresh = available.kept;
  const usage = usageOf(readFresh);
  const usedObservations = usedPartObservations(readWindow, usdUyu);
  const parts = buildPartTable({ newObservations: input.newObservations, usedObservations, previous: input.previousParts, newOk: input.newOk, day: dayOf(now), usage });
  const table = new Map(parts.map((row) => [row.slug, row]));
  const notebookRefs = new Map(Object.entries(input.notebookRefs));
  const stats = { heldForDetail: 0, impossiblePrice: 0 };
  const cohorts = new Map<string, ComparableGroup>();
  const rows = buildComputerCatalog({ read: readFresh, table, notebookRefs, usdUyu, day: dayOf(now), stats, cohorts });
  const comparables = buildComparableGroups({ rows, cohorts, usedObservations, table });
  console.log(`[computadoras] comparables: ${comparables.length} grupos, ${comparables.reduce((total, group) => total + group.n, 0)} avisos`);
  console.log(`[computadoras] moneda: ${rows.filter((row) => row.currencyInferred).length} avisos con dólares deducidos, ${stats.impossiblePrice} sin publicar porque su precio no cierra en pesos ni en dólares`);
  const report = buildNotebookReport(rows, notebookRefs, now.toISOString());
  const presets = buildPresets(table);
  const partOffers = [...(input.offers ?? []), ...usedOffersFrom(readFresh, rows)].map((offer) => withPricing(offer, table));
  const builds = buildGrid(partOffers, table, now.toISOString());
  const analysis = buildPartsAnalysis({ parts, offers: partOffers, rows, grid: builds, now });
  console.log(`[computadoras] ofertas de piezas: ${partOffers.length} (${analysis.counts.newOffers} nuevas de ${analysis.counts.stores} tiendas y Mercado Libre, ${analysis.counts.usedOffers} usadas) · ${builds.builds.length} armados`);

  // Una fuente que no corrió hoy conserva su fecha de la última vez que anduvo.
  const lastOk = new Map((previousMeta?.sources ?? []).map((source) => [source.id, source.lastOkAt]));
  for (const source of sources) if (!source.lastOkAt) source.lastOkAt = lastOk.get(source.id) ?? null;
  for (const old of previousMeta?.sources ?? []) if (!sources.some((source) => source.id === old.id)) sources.push({ ...old, note: `sin leer en esta corrida (${input.fast ? "horaria" : "diaria"})` });

  const meta: ComputerMeta = {
    generatedAt: now.toISOString(),
    freshDays: COMPUTER_FRESH_DAYS,
    usdUyu: round(usdUyu * 100) / 100,
    counts: {
      total: rows.length,
      computers: rows.filter((row) => row.kindGroup === "computer").length,
      parts: rows.filter((row) => row.kindGroup === "part").length,
      facebook: rows.filter((row) => row.source === "facebook").length,
      mercadolibre: rows.filter((row) => row.source === "mercadolibre").length,
      withValuation: rows.filter((row) => row.valuation).length,
      withNewTotal: rows.filter((row) => row.valuation?.newTotalUsd).length,
      withUsedTotal: rows.filter((row) => row.valuation?.usedTotalUsd).length,
      opportunities: rows.filter((row) => row.opportunity).length,
      heldForDetail: stats.heldForDetail,
      detailRead: rows.filter((row) => row.detailRead).length,
      photoRead: rows.filter((row) => row.photoRead).length,
    },
    sources,
    partsPriced: parts.filter((row) => row.new || row.used).length,
    presets,
  };
  return { rows, parts, comparables, meta, presets, report, partOffers, builds, analysis };
}

/**
 * La fila entera de las que se vendieron o dejaron de publicarse, para `/computadoras-usadas-uruguay/vendidas`
 * (docs/app/AVISOS_VENDIDOS.md). Se arma con las vigentes al lado, que son las que dicen la moneda de un
 * precio dudoso y cuánto piden por sus iguales. Sin oportunidad: ya no se puede comprar.
 */
export function closedComputerRows(input: {
  closed: readonly RawComputerListing[];
  details: ReadonlyMap<string, FacebookComputerDetail>;
  photoReads: ReadonlyMap<string, ComputerPhotoRead>;
  live: readonly ReadListing[];
  parts: readonly PartRow[];
  notebookRefs: Refs["notebooks"];
  usdUyu: number;
}): ComputerCatalogRow[] {
  const slugs = new Set(input.closed.map((raw) => raw.slug));
  // Un aviso que Facebook ya no muestra conserva la ficha que se le leyó cuando estaba.
  const details = new Map([...input.details].map(([id, detail]) => [id, { ...detail, gone: false }]));
  const read = [...input.live.filter(({ raw }) => !slugs.has(raw.slug)), ...readListings(input.closed, details, input.photoReads)];
  return buildComputerCatalog({ read, table: new Map(input.parts.map((row) => [row.slug, row])), notebookRefs: new Map(Object.entries(input.notebookRefs)), usdUyu: input.usdUyu })
    .filter((row) => slugs.has(row.slug))
    .map((row) => ({ ...row, opportunity: null }));
}

/** `--replay=<archivo>`: rearma la vista previa desde un `--dump`, sin leer ninguna fuente ni la base. */
function replay(file: string, jsonOut: string | undefined): void {
  const dump = JSON.parse(readFileSync(file, "utf8")) as Dump;
  const { rows, parts, comparables, meta, presets, report, partOffers, builds, analysis } = assemble({
    ...dump,
    now: new Date(dump.at),
    fast: false,
    details: new Map(dump.details.map((detail) => [detail.id, detail])),
    photoReads: new Map((dump.photoReads ?? []).map((read) => [read.slug, read])),
    unavailable: new Map(),
  });
  const opportunities = rows.filter((row) => row.opportunity);
  console.log(`[computadoras] (replay) oportunidades ${opportunities.length} (${opportunities.filter((row) => row.opportunity!.tier === "solida").length} sólidas) · informe de notebooks: ${report ? `${report.total} avisos` : "sin muestra"}`);
  console.log(`[computadoras] (replay) ${JSON.stringify(meta.counts)} · piezas con precio ${meta.partsPriced}`);
  for (const preset of presets) console.log(`[computadoras] ${preset.label}: ${preset.totalUsd ? `US$ ${preset.totalUsd}` : `falta ${preset.missing.join(", ")}`}`);
  if (jsonOut) {
    mkdirSync(dirname(jsonOut), { recursive: true });
    writeFileSync(jsonOut, JSON.stringify({ meta, items: rows, parts, comparables, notebookReport: report, partOffers, builds, analysis }, null, 1));
    console.log(`[computadoras] vista previa en ${jsonOut}`);
  }
}

// Behind `require.main` so a test can import `assemble` without starting the job.
if (require.main === module) {
  main().catch((error) => {
    console.error("[computadoras] falló:", error instanceof Error ? error.message : error);
    process.exit(1);
  });
}
