// Daily: the recall campaigns the Ministry of Economy publishes and what a service costs per model, for
// the models the used-car directory and the 0 km catalogue hold (classes/autos/care/). APP DB `carcares`, read as is by the
// advert page and the model's price page. `--dry-run` reads and prints, writes nothing.
//
// On Sundays (and the first time) it also reads the battery and range of every electric car in URSEA's
// labelling register. Recalls are incremental: the list is newest first, so a run stops at the first page it already knows
// whole; Sundays walk the entire list. A source that does not answer keeps what was published.
import "./sentry_job";
import "dotenv/config";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { buildCareRecords, type CarCareRecord } from "./classes/autos/care/build";
import { electricByModel, readElectricVersions, type CareElectric } from "./classes/autos/care/electric";
import {
  OFFICIAL_SOURCES, confirmsOfficialPrice, officialByModel, officialResultUrl, parseOfficialVersions, type CareOfficial, type OfficialSource,
} from "./classes/autos/care/official";
import { parseRecallList, parseRecallNotice, RECALLS_BASE, RECALLS_LIST, type CareModel, type RecallNotice } from "./classes/autos/care/recalls";
import { SERVICE_SHOP, servicesByModel, type CareService, type ShopProduct } from "./classes/autos/care/services";
import { withNewCarModels } from "./classes/autos/modelTargets";
import { loadNewCatalogMeta } from "./classes/autos/newStore";
import { loadCatalogMeta } from "./classes/autos/store";
import { CarCareModel, CarRecallNoticeModel } from "./classes/models/CarCare";
import { CarMarketSnapshotModel } from "./classes/models/CarMarketSnapshot";

const USER_AGENT = "CambioUruguayBot/1.0 (+https://cambio-uruguay.com)";
const GAP_MS = 1_000;
const MAX_LIST_PAGES = 60;
/** A quarter of the packs the shop had on 2026-12-03 (337): fewer means the read failed, not the shop. */
const MIN_PRODUCTS = 80;
/** Same idea for URSEA's register (530 electric versions on 2026-12-03). */
const MIN_ELECTRIC = 150;
const sleep = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

async function read(url: string): Promise<Response> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, { headers: { "user-agent": USER_AGENT }, signal: AbortSignal.timeout(40_000) });
      if (response.ok) return response;
      throw new Error(`HTTP ${response.status}`);
    } catch (error) {
      if (attempt >= 3) throw error;
      await sleep(5_000 * attempt);
    }
  }
}

async function loadModels(): Promise<CareModel[]> {
  const docs = await CarMarketSnapshotModel.find({}).select({ _id: 0, key: 1, "snapshot.brand": 1, "snapshot.model": 1 }).lean();
  const used = docs.map(doc => ({ slug: String(doc.key), brand: String(doc.snapshot?.brand ?? ""), model: String(doc.snapshot?.model ?? ""), listings: 0 }));
  return withNewCarModels(used, (await loadNewCatalogMeta())?.models ?? [])
    .map(({ slug, brand, model }) => ({ marketSlug: slug, brand, model }));
}

/** The notices not stored yet. Throws when the list does not answer; a single bad notice is only logged. */
async function readNewNotices(known: ReadonlySet<string>, full: boolean, now: Date): Promise<RecallNotice[]> {
  const pending: Array<{ path: string; title: string }> = [];
  for (let page = 0; page < MAX_LIST_PAGES; page++) {
    const links = parseRecallList(await (await read(`${RECALLS_LIST}?page=${page}`)).text());
    if (!links.length) {
      if (page === 0) throw new Error("la lista de alertas no trae notas: cambió la página");
      break;
    }
    const fresh = links.filter(link => !known.has(link.path) && !pending.some(item => item.path === link.path));
    pending.push(...fresh);
    if (!fresh.length && !full) break;
    await sleep(GAP_MS);
  }
  const notices: RecallNotice[] = [];
  for (const link of pending) {
    try {
      const notice = parseRecallNotice(await (await read(`${RECALLS_BASE}${link.path}`)).text(), link, now);
      if (notice) notices.push(notice);
      else console.warn(`[autos-care] nota sin «Producto:»: ${link.path}`);
    } catch (error) {
      console.warn(`[autos-care] no se pudo leer ${link.path}: ${String((error as Error).message)}`);
    }
    await sleep(GAP_MS);
  }
  return notices;
}

async function readShop(category: number): Promise<ShopProduct[]> {
  const products: ShopProduct[] = [];
  for (let page = 1; page <= 10; page++) {
    const rows = (await (await read(`${SERVICE_SHOP.url}/wp-json/wc/store/v1/products?category=${category}&per_page=100&page=${page}`)).json()) as ShopProduct[];
    if (!Array.isArray(rows) || !rows.length) break;
    products.push(...rows);
    await sleep(GAP_MS);
  }
  return products;
}

/**
 * One brand's official list. Throws on a thin read or when the result page of one version does not say
 * the same price in US dollars with VAT: the caller then keeps what that brand had.
 */
async function readOfficial(source: OfficialSource, models: readonly CareModel[], readAt: string): Promise<Map<string, CareOfficial>> {
  const versions = parseOfficialVersions(await (await read(source.url)).text());
  if (versions.length < source.minVersions) throw new Error(`sólo ${versions.length} versiones`);
  await sleep(GAP_MS);
  const probe = versions[0]!;
  if (!confirmsOfficialPrice(await (await read(officialResultUrl(source, probe))).text(), probe.steps[0]!.usd))
    throw new Error(`el resultado de «${probe.name}» no dice US$ ${probe.steps[0]!.usd} con IVA: cambió la página o la moneda`);
  return officialByModel(source, versions, models, readAt);
}

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  if (!appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const now = new Date();
  const failures: string[] = [];
  const models = await loadModels();
  if (!models.length) throw new Error("No hay modelos publicados: no hay nada que cruzar");

  const stored = (await CarRecallNoticeModel.find({}).select({ _id: 0, __v: 0 }).lean()) as unknown as RecallNotice[];
  let notices = stored;
  try {
    const fresh = await readNewNotices(new Set(stored.map(notice => notice.path)), now.getUTCDay() === 0 || !stored.length, now);
    if (fresh.length && !dryRun) {
      await CarRecallNoticeModel.createIndexes();
      await CarRecallNoticeModel.bulkWrite(fresh.map(notice => ({ replaceOne: { filter: { path: notice.path }, replacement: notice, upsert: true } })));
    }
    notices = [...stored, ...fresh];
    console.log(`[autos-care] campañas: ${fresh.length} nuevas, ${notices.length} en total`);
  } catch (error) {
    failures.push(`campañas: ${String((error as Error).message)}`);
  }

  const previous = new Map(((await CarCareModel.find({}).select({ _id: 0, __v: 0 }).lean()) as unknown as CarCareRecord[]).map(record => [record.marketSlug, record]));
  const keep = (field: "service" | "belt"): Map<string, CareService> =>
    new Map([...previous].flatMap(([slug, record]) => (record[field] ? [[slug, record[field]!] as const] : [])));
  let pack = keep("service");
  let belt = keep("belt");
  try {
    const [packs, belts] = [await readShop(SERVICE_SHOP.packCategory), await readShop(SERVICE_SHOP.beltCategory)];
    if (packs.length < MIN_PRODUCTS || !belts.length) throw new Error(`sólo ${packs.length} services y ${belts.length} correas`);
    pack = servicesByModel(packs, "pack", models, now.toISOString());
    belt = servicesByModel(belts, "belt", models, now.toISOString());
    console.log(`[autos-care] service: ${pack.size} modelos; correa: ${belt.size}`);
  } catch (error) {
    failures.push(`service: ${String((error as Error).message)}`);
  }

  // El directorio tiene decenas de modelos eléctricos con uno o dos avisos, que no llegan a tener tabla de precios.
  const electricModels = withNewCarModels((await loadCatalogMeta())?.models ?? [], models.map(model => ({ ...model, slug: model.marketSlug, listings: 0 })))
    .map(({ slug, brand, model }): CareModel => ({ marketSlug: slug, brand, model }));
  let electric: Map<string, CareElectric> = new Map([...previous].flatMap(([slug, record]) => (record.electric ? [[slug, record.electric] as const] : [])));
  // Lo guardado sin sus versiones es de antes del 2026-12-31: se relee sin esperar al domingo.
  if (now.getUTCDay() === 0 || !electric.size || [...electric.values()].some(item => !item.list)) {
    try {
      const versions = await readElectricVersions(USER_AGENT);
      if (versions.length < MIN_ELECTRIC) throw new Error(`sólo ${versions.length} versiones`);
      electric = electricByModel(versions, electricModels, now.toISOString());
      console.log(`[autos-care] eléctricos: ${versions.length} versiones, ${electric.size} modelos`);
    } catch (error) {
      failures.push(`eléctricos: ${String((error as Error).message)}`);
    }
  }

  const official = new Map<string, CareOfficial>();
  for (const source of OFFICIAL_SOURCES) {
    try {
      const fresh = await readOfficial(source, models, now.toISOString());
      for (const [slug, value] of fresh) official.set(slug, value);
      console.log(`[autos-care] lista oficial ${source.brand}: ${fresh.size} modelos`);
    } catch (error) {
      // What this brand had stays; the app stops showing it after 60 days without a read.
      for (const [slug, record] of previous) if (record.official?.brand === source.brand) official.set(slug, record.official);
      failures.push(`oficial ${source.brand}: ${String((error as Error).message)}`);
      console.warn(`[autos-care] lista oficial ${source.brand}: ${String((error as Error).message)}; queda la anterior`);
    }
    await sleep(GAP_MS);
  }

  const records = buildCareRecords(models, notices, { pack, belt, electric, official }, now.toISOString(), electricModels);
  console.log(`[autos-care] ${records.length} modelos, ${records.filter(record => record.recalls.length).length} con campañas${failures.length ? `; fallas: ${failures.join("; ")}` : ""}`);
  if (dryRun) {
    console.log(JSON.stringify(records.slice(0, 5), null, 2));
    return;
  }
  // The two daily sources down: nothing new to say, and the exit code opens the issue.
  if (failures.filter(failure => failure.startsWith("campañas") || failure.startsWith("service")).length === 2) throw new Error(failures.join("; "));
  if (records.length < previous.size * 0.5) throw new Error(`corrida flaca: ${records.length} modelos contra ${previous.size}`);
  await CarCareModel.createIndexes();
  await CarCareModel.bulkWrite(records.map(record => ({ replaceOne: { filter: { marketSlug: record.marketSlug }, replacement: record, upsert: true } })));
  await CarCareModel.deleteMany({ marketSlug: { $nin: records.map(record => record.marketSlug) } });
}

main()
  .then(async () => {
    await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos-care] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
