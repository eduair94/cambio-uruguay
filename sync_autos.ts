import "./sentry_job";
import "dotenv/config";
import fs from "fs";
import { appConnection, appDbConfigured } from "./classes/appdb";
import { analyzeCars } from "./classes/autos/analyze";
import { reviewGrades } from "./classes/carreviews/score";
import { loadReviewReports } from "./classes/carreviews/store";
import { buildCarDictionary } from "./classes/autos/catalog/dictionary";
import { guideKey, type CarGuideEntry } from "./classes/autos/catalog/guide";
import { attachReferences, dedupeAcrossSources, referenceMedians, sourceCoverage } from "./classes/autos/dedupe";
import { attachBodyType } from "./classes/autos/bodyType";
import type { CareElectric } from "./classes/autos/care/electric";
import { attachDimensions } from "./classes/autos/dimensions";
import { attachElectric } from "./classes/autos/electric";
import { keepWanted, wantedCopies } from "./classes/closedlistings/snapshots";
import { readClosedNow } from "./classes/closedlistings/sources";
import { stampCopies } from "./classes/closedlistings/stamp";
import { attachModelFacts } from "./classes/autos/modelFacts";
import { attachSafety } from "./classes/autos/ncap";
import { attachModelFuel, insuranceFuelOf, mostlyElectricModels } from "./classes/autos/modelFuel";
import { dropImpossibleYears } from "./classes/autos/modelYears";
import { dropImplausiblePrices, priceDropSummary } from "./classes/autos/priceSanity";
import { attachFuelEconomy } from "./classes/autos/fuelEconomy";
import { inferDealerAccounts } from "./classes/autos/contacts/accounts";
import { branchContacts, refreshBranchSites } from "./classes/autos/contacts/branchContacts";
import type { DealerWeb } from "./classes/autos/contacts/dealerWeb";
import { buildCarContacts, CAR_CONTACT_MAX_AGE_DAYS, contactSummary } from "./classes/autos/contacts/build";
import { carContactHash } from "./classes/autos/contacts/optout";
import { DEALER_CONTACT_SOURCES, readDealerContacts, type DealerContactRecord } from "./classes/autos/contacts/dealers";
import { buildCarCostBase, buildPatenteIndex, costClaimOf, INSURANCE_READER_VERSION, type CarCostClaim } from "./classes/autos/declaredCosts";
import { fetchCarDetails } from "./classes/autos/detail";
import { buildTrimIndex, mineTrims, type TrimCorpusRow, type TrimIndex } from "./classes/autos/catalog/trims";
import { carKey, enrichCarListing } from "./classes/autos/enrich";
import { runFacebook } from "./classes/autos/facebookRun";
import { buildMarketSnapshots } from "./classes/autos/market";
import { buildNewCarCatalog, foldNewCarCopies, newCarPrices, newCarVersions, usedCarPrices, withNewCarDetail, type NewCarPrices } from "./classes/autos/newCars";
import { CAR_NEW_CATALOG_COLLECTION, CAR_NEW_META_KEY, loadNewCatalogMeta, loadStoredNewCars, publishNewCarCatalog } from "./classes/autos/newStore";
import { fold, slugify } from "./classes/autos/normalize";
import { createOwnership, fetchCarFuelPrices } from "./classes/autos/ownership";
import { attachSize } from "./classes/autos/size";
import { IS_A_PART } from "./classes/autos/sources/common";
import { advertOf, buildCarCatalog, buildOpportunitySnapshot, buildRiskSnapshot, CAR_CATALOG_FRESH_DAYS, publicCarListing } from "./classes/autos/project";
import { buildCarAdvisor } from "./classes/autos/advisor";
import { electricModels, gradeModelYears } from "./classes/autos/repuestosGrade";
import { partsIndex, type CarPartsRecord } from "./classes/autos/repuestos";
import type { PublicCarPartsGrade, PublicCarPartsReport, PublicCarReviewGrade } from "./classes/autos/publicTypes";
import { createDealerOffer } from "./classes/autos/dealerOffer";
import { buildCarReport, CAR_REPORT_POLICY } from "./classes/autos/report";
import { buildCarResale } from "./classes/autos/resale";
import { fitSaleSpeed, saleSpeedOf, type SaleSpeedModel } from "./classes/autos/saleSpeed";
import { quantile } from "./classes/autos/stats";
import { analyzeCarRisk } from "./classes/autos/riskAnalyze";
import { harvestWebSource, sourceEnabled, WEB_SOURCES } from "./classes/autos/sources";
import type { WebCarContext } from "./classes/autos/sources/common";
import { harvestMercadoLibreCars } from "./classes/autos/sources/mercadolibre";
import {
  CAR_CATALOG_COLLECTION, collapseRefusal, loadBranchSnapshots, loadCarsByKey, saveBranchSnapshots, sameMlCar, loadCareElectric, loadCatalogMeta, loadContactOptOuts, loadCostClaims, loadCostReader, loadDealerContacts, loadGuideEntries, loadHarvestMeta, loadMlContacts, loadNcapSnapshot, loadOpportunityStats, loadPastCarsWithCosts,
  loadRetiredCarSpans, loadSaleSpeedObservations, loadSourceMetas, loadStoredCars,
  loadVocabularies, mergeVocabularies, publishCarCatalog, publishCarContacts, publishCarMarkets, publishedCarKeys, saveCarDetails, saveCarHarvest,
  loadCarPartsRecords, saveCarAdvisorSnapshot, saveCarPartsReports, saveCarOpportunitySnapshot, saveCarReportSnapshot, saveCarResaleSnapshot, saveCarRiskSnapshot, saveCostClaims, saveCostReader, saveDealerContacts, saveFbWanted, saveHarvestMeta, saveRefusal,
  saveSourceHarvest, saveSourceMeta, saveVocabularies,
  sourceMetaRecord,
} from "./classes/autos/store";
import type {
  CarDetail, CarHarvestResult, CarListing, CarModelVocabulary, CarSource, CarSourceResult, RawCarListing, StoredCar,
} from "./classes/autos/types";
import { fetchUsdUyuRate } from "./classes/rentals/rate";
import { previousUsdUyu } from "./classes/autos/rateFallback";
import { dropUnavailableFacebook, loadFacebookUnavailable } from "./classes/fbphotos/unavailable";

const argument = (name: string): string | undefined =>
  process.argv.find(arg => arg.startsWith(`--${name}=`))?.slice(name.length + 3);

function storedFrom(listings: readonly RawCarListing[], details: ReadonlyMap<string, CarDetail> = new Map()): StoredCar[] {
  return listings.map(listing => {
    const key = carKey(listing.id, listing.source);
    return {
      key, firstSeen: listing.observedAt, lastSeen: listing.observedAt, listing,
      priceHistory: [{ price: listing.price, currency: listing.currency, observedAt: listing.observedAt }],
      retiredAt: null, missedFullSweeps: 0, detail: details.get(key) ?? null,
    };
  });
}

function failedSource(source: CarSource, startedAt: string, error: unknown): CarSourceResult {
  return {
    source, ok: false, complete: false, listings: [], details: new Map(), requests: 0,
    // Only the error class: messages can carry URLs or hosts.
    note: `falla del lector: ${String((error as Error)?.name || "Error")}`, startedAt, finishedAt: new Date().toISOString(),
  };
}

/** What the version miner reads from a stored advert: the seller's words plus ML's own "Versión". */
const trimRowOf = (doc: StoredCar): TrimCorpusRow => ({
  brandId: doc.listing.brandId, modelId: doc.listing.modelId, brand: doc.listing.brand, model: doc.listing.model,
  title: doc.listing.title, specText: doc.listing.specText ?? null, version: doc.detail?.version ?? null,
});

/**
 * Lo leído hoy más lo guardado. La primera vez, y cada vez que cambia cómo se lee el seguro, también lo que
 * dijeron los avisos que ya se retiraron (`enrich` les da el precio al contado, como a los vigentes).
 */
async function costClaims(
  listings: readonly CarListing[], enrich: (doc: StoredCar, detail: CarDetail | null) => CarListing, now: Date, dryRun: boolean,
): Promise<CarCostClaim[]> {
  const electricModels = mostlyElectricModels(listings);
  const claimOf = (listing: CarListing): CarCostClaim | null =>
    costClaimOf(listing, listing.detail?.description, listing.detail?.readAt, insuranceFuelOf(listing, electricModels));
  const isClaim = (claim: CarCostClaim | null): claim is CarCostClaim => !!claim;
  const current = listings.map(claimOf).filter(isClaim);
  if (dryRun) return current;
  // Un agregado de más: si la base falla en cualquier paso, la corrida sigue con lo que tiene.
  let saved: CarCostClaim[] = [];
  let past: CarCostClaim[] = [];
  try {
    saved = await loadCostClaims(now);
    const pending = (await loadCostReader()) !== INSURANCE_READER_VERSION;
    const before = new Map(saved.map(claim => [claim.key, claim]));
    // El combustible de un vigente pasó por el consenso de su modelo; el de un retirado no: manda el guardado.
    if (pending) past = (await loadPastCarsWithCosts(now)).map(doc => claimOf(enrich(doc, doc.detail ?? null))).filter(isClaim)
      .map(claim => ({ ...claim, electric: before.get(claim.key)?.electric ?? claim.electric }));
    await saveCostClaims([...past, ...current]);
    if (pending) {
      await saveCostReader(INSURANCE_READER_VERSION, now.toISOString());
      console.log(`[autos] costos declarados: ${past.length} avisos retirados releídos con el lector ${INSURANCE_READER_VERSION}`);
    }
  } catch (error) {
    console.error("[autos] costos declarados: no se pudo leer o guardar:", error);
  }
  return [...new Map([...saved, ...past, ...current].map(claim => [claim.key, claim])).values()];
}

/** Cuántas filas de avisos cerrados arma cada corrida: la primera vez hay 24.000 esperando. */
const CLOSED_COPIES_MAX = 3_000;

async function main(): Promise<void> {
  const dryRun = process.argv.includes("--dry-run");
  const fast = process.argv.includes("--fast");
  const analyzeOnly = process.argv.includes("--analyze-only");
  const withFacebook = process.argv.includes("--with-facebook");
  const reportFile = argument("report");
  const snapshotFile = argument("harvest-snapshot");
  const newSnapshotFile = argument("new-snapshot");
  const saveHarvestFile = argument("save-harvest");
  const sourcesArgument = argument("sources");
  if (sourcesArgument) process.env.AUTOS_SOURCES = sourcesArgument;
  // Replaying an old harvest into production would move lastSeen back and un-retire adverts
  // the real world has since dropped; only a --dry-run may read one.
  if ((snapshotFile || newSnapshotFile) && !dryRun) throw new Error("--harvest-snapshot and --new-snapshot require --dry-run");
  if (!dryRun && !appDbConfigured()) throw new Error("APP_MONGO_URI is required; refusing to use a different database");
  const mlEnabled = sourceEnabled("mercadolibre");
  const now = new Date();
  const maxYear = now.getUTCFullYear() + 1;
  let usdUyu = await fetchUsdUyuRate();
  if (!(usdUyu > 0) && appDbConfigured()) {
    // The rates API is down: the last publication's rate, if it is recent (classes/autos/rateFallback.ts).
    const previous = previousUsdUyu(await loadCatalogMeta().catch(() => null), now);
    if (previous) {
      console.warn(`[autos] sin cotización en vivo; se usa la de la última publicación: ${previous.rate} (${previous.at})`);
      usdUyu = previous.rate;
    }
  }
  if (!(usdUyu > 0)) throw new Error("No current USD/UYU reference; keeping previous publication");

  // 1. Mercado Libre.
  let harvest: CarHarvestResult | null = null;
  if (snapshotFile) harvest = JSON.parse(fs.readFileSync(snapshotFile, "utf8").replace(/^\uFEFF/, ""));
  else if (!analyzeOnly && mlEnabled) {
    harvest = await harvestMercadoLibreCars({
      mode: fast ? "fast" : "full",
      // Sequential and spaced on purpose: a burst makes the shared bridge fall back to its proxy for
      // 10 minutes for every job (see CAR_HARVEST_RETRY). ~1,750 pages take about two hours.
      maxRequests: Number(process.env.AUTOS_ML_MAX_REQUESTS || (fast ? 800 : 4_000)),
      maxDurationMs: (fast ? 20 : 150) * 60_000,
      concurrency: Number(process.env.AUTOS_ML_CONCURRENCY || 1),
      gapMs: Number(process.env.AUTOS_ML_GAP_MS || 1_500),
      onProgress: message => console.log(message),
    });
    console.log(`[autos] harvest ${harvest.mode}: ${harvest.listings.length} adverts, ${harvest.requests} requests, ${harvest.failedPages} failed pages, ${harvest.cooldowns} outage waits${harvest.note ? `, ${harvest.note}` : ""}`);
  } else if (!mlEnabled) {
    console.log("[autos] Mercado Libre desactivado: sólo las demás fuentes y lo guardado");
  }
  if (harvest && saveHarvestFile) fs.writeFileSync(saveHarvestFile, JSON.stringify(harvest));

  let vocabularies: CarModelVocabulary[] = dryRun ? [] : await loadVocabularies();
  if (harvest) vocabularies = mergeVocabularies(vocabularies, harvest.vocabularies);
  // What Mercado Libre itself publishes, kept apart: its names beat a mined one when both match.
  const mlVocabularies = vocabularies.map(vocabulary => ({ ...vocabulary, trims: [...vocabulary.trims] }));
  if (harvest && !dryRun) {
    const saved = await saveCarHarvest(harvest);
    await saveVocabularies(vocabularies, harvest.finishedAt);
    await saveHarvestMeta(harvest);
    console.log(`[autos] stored ${saved.upserted} adverts, retired ${saved.retired}`);
  }
  const dryDocs: StoredCar[] = dryRun && harvest ? storedFrom(harvest.listings) : [];
  const loadDocs = async (): Promise<StoredCar[]> => (dryRun ? dryDocs : loadStoredCars(now));

  // 2. Every source is identified against the ML dictionary, so its cars join ML's cohorts.
  let stored = await loadDocs();
  // Mercado Libre's own facet leaves 515 of 932 models without a single version name, so the rest of
  // the vocabulary is mined from the corpus we already hold (classes/autos/catalog/trims.ts).
  vocabularies = mineTrims(stored.map(doc => trimRowOf(doc)), vocabularies);
  const trimsByModel = new Map(vocabularies.map(vocabulary => [`${vocabulary.brandId}|${vocabulary.modelId}`, vocabulary.trims]));
  const officialTrims = new Map(mlVocabularies.map(vocabulary => [`${vocabulary.brandId}|${vocabulary.modelId}`, vocabulary.trims]));
  const trimIndexes = new Map(
    [...trimsByModel].map(([key, trims]) => [key, buildTrimIndex(trims, officialTrims.get(key) ?? [])] as const),
  );
  interface ModelVersions { trims: readonly string[]; index?: TrimIndex }
  const modelKeyOf = (doc: StoredCar): string => `${doc.listing.brandId}|${doc.listing.modelId}`;
  const versionsOf = (doc: StoredCar): ModelVersions => ({ trims: trimsByModel.get(modelKeyOf(doc)) ?? [], index: trimIndexes.get(modelKeyOf(doc)) });
  const enrich = (doc: StoredCar, detail: CarDetail | null, versions: ModelVersions = versionsOf(doc)): CarListing => {
    return enrichCarListing(doc.listing, {
      usdUyu, trims: versions.trims, trimIndex: versions.index,
      firstSeen: doc.firstSeen, lastSeen: doc.lastSeen, priceHistory: doc.priceHistory ?? [], detail,
      photoCheck: doc.photoCheck ?? null,
    });
  };
  const dictionary = buildCarDictionary(stored.map(doc => doc.listing), vocabularies, mlVocabularies);
  const guide: Map<string, CarGuideEntry> = dryRun ? new Map() : await loadGuideEntries();
  // Las estrellas de Latin NCAP: el listado lo lee una vez por semana sync_autos_ncap.ts.
  const ncap = dryRun ? null : await loadNcapSnapshot().catch(() => null);
  // Lo que URSEA registra por modelo eléctrico (sync_autos_care.ts). Si no se lee, queda lo que dicen los avisos.
  const electric: Map<string, CareElectric> = dryRun ? new Map() : await loadCareElectric().catch(error => {
    console.error("[autos] registro de eléctricos no disponible; la autonomía sale sólo de los avisos:", error);
    return new Map<string, CareElectric>();
  });
  const sourceResults: CarSourceResult[] = [];
  let dealerRecords: DealerContactRecord[] = [];
  if (!analyzeOnly && !fast) {
    for (const source of WEB_SOURCES) {
      if (!sourceEnabled(source)) continue;
      const context: WebCarContext = { observedAt: new Date().toISOString(), maxYear, dictionary };
      let result: CarSourceResult;
      try {
        result = await harvestWebSource(source, context);
      } catch (error) {
        result = failedSource(source, context.observedAt, error);
      }
      console.log(`[autos] ${source}: ${result.listings.length} avisos, ${result.requests} lecturas, ${result.complete ? "completa" : result.ok ? "parcial" : "falló"}${result.note ? `, ${result.note}` : ""}`);
      sourceResults.push(result);
      if (dryRun) dryDocs.push(...storedFrom(result.listings, result.details));
      else {
        const saved = await saveSourceHarvest(result);
        await saveSourceMeta(result);
        console.log(`[autos] ${source}: stored ${saved.upserted}, retired ${saved.retired}`);
      }
    }
    // El número comercial de cada automotora sale de la página de contacto de su propia web: una
    // lectura por corrida diaria (classes/autos/contacts/dealers.ts). La horaria usa lo guardado.
    dealerRecords = await readDealerContacts(dryRun ? new Map() : await loadDealerContacts(), {
      sources: DEALER_CONTACT_SOURCES.filter(source => sourceEnabled(source)),
    });
    console.log(`[autos] contacto de automotoras: ${dealerRecords.map(record => `${record.source}=${record.ok ? record.phones.length : `0 (${record.note})`}`).join(" ")}`);
    if (!dryRun) await saveDealerContacts(dealerRecords);
  }

  // 3. Facebook: its currency is deduced against the other sources' medians (then the ML guide).
  if (!analyzeOnly && sourceEnabled("facebook") && (!dryRun || withFacebook)) {
    stored = await loadDocs();
    const known = stored.filter(doc => doc.listing.source !== "facebook").map(doc => enrich(doc, doc.detail));
    const medians = referenceMedians(known);
    const slugsById = new Map(dictionary.models.map(model => [`${model.brandId}|${model.modelId}`, [slugify(model.brand), slugify(model.model)] as const]));
    const brandCounts = new Map<string, number>();
    for (const doc of stored) brandCounts.set(doc.listing.brand, (brandCounts.get(doc.listing.brand) ?? 0) + 1);
    const facebook = await runFacebook({
      fast, dryRun, now, dictionary, maxYear, usdUyu,
      brandQueries: [...brandCounts].sort((a, b) => b[1] - a[1]).slice(0, 20).map(([brand]) => brand),
      referenceUsd: (brandId, modelId, year) => {
        const median = medians.get(`${brandId}|${modelId}|${year}`);
        if (median) return median;
        const slugs = slugsById.get(`${brandId}|${modelId}`);
        return (slugs && guide.get(guideKey(slugs[0], slugs[1], year))?.averageUsd) || null;
      },
    });
    const result = facebook.result;
    console.log(`[autos] facebook: ${facebook.cardsRead} tarjetas, ${facebook.itemsRead} fichas, ${result.listings.length} autos identificados${result.note ? `, ${result.note}` : ""}`);
    sourceResults.push(result);
    if (dryRun) dryDocs.push(...storedFrom(result.listings, result.details));
    else {
      const saved = await saveSourceHarvest(result, { retireKeys: facebook.retireKeys });
      await saveSourceMeta(result);
      console.log(`[autos] facebook: stored ${saved.upserted}, retired ${saved.retired}`);
    }
  }

  // 4. Analysis over every source, one row per car.
  stored = await loadDocs();
  // A Facebook car Facebook marks sold, reserved or paused (classes/fbphotos/unavailable.ts) is not
  // a car on offer: it leaves before enrichment, so no cohort, opportunity, report or catalogue row
  // counts it. Read after the Facebook pass above recorded what it saw. The rows stay stored.
  const unavailable = dryRun ? new Map<string, unknown>() : await loadFacebookUnavailable();
  let fbUnavailable = 0;
  // Fuel economy and body type last: an advert that states neither takes what the OTHER adverts of
  // its model state, so both need the whole catalogue (classes/autos/fuelEconomy.ts, ./bodyType.ts).
  const describe = (cars: CarListing[]): CarListing[] =>
    attachElectric(attachSafety(attachSize(attachDimensions(attachModelFacts(attachBodyType(attachFuelEconomy(cars))))), ncap), electric);
  // Y el ultimo paso saca los avisos cuyo precio no puede ser el de ese auto, ANTES del analisis,
  // para que el mismo veredicto valga para el catalogo, las oportunidades, el riesgo y el informe
  // (classes/autos/priceSanity.ts). Un precio que no es un precio tampoco es una cohorte ni un
  // comparable.
  const enrichAll = (docs: readonly StoredCar[], extra: ReadonlyMap<string, CarDetail>): CarListing[] => {
    const available = dropUnavailableFacebook(docs, unavailable);
    fbUnavailable = available.dropped;
    // Un año que el modelo no puede tener sale antes de armar cohortes (classes/autos/modelYears.ts).
    const years = dropImpossibleYears(available.kept.map(doc => enrich(doc, extra.get(doc.key) ?? doc.detail)));
    if (years.dropped.length)
      console.log(`[autos] años imposibles para el modelo: ${years.dropped.length} retirados (${years.dropped.slice(0, 10).map(c => `${c.key} ${c.year}`).join(" | ")})`);
    // The model's fuel goes first: it can put an electric car in its EV cohort (./classes/autos/modelFuel.ts).
    const enriched = describe(attachReferences(attachModelFuel(years.kept), guide));
    // Un repuesto publicado en la categoría de autos tiene precio de repuesto, así que ninguna banda
    // de precios lo va a agarrar: se va por lo que dice ser (classes/autos/sources/common.ts).
    const parts = enriched.filter(listing => IS_A_PART.test(fold(listing.title).trim()));
    if (parts.length) console.log(`[autos] repuestos publicados como autos: ${parts.length} retirados (${parts.map(p => p.title.slice(0, 40)).join(" | ")})`);
    const partKeys = new Set(parts.map(listing => listing.key));
    const { kept, dropped } = dropImplausiblePrices(enriched.filter(listing => !partKeys.has(listing.key)));
    if (dropped.length) {
      console.log(`[autos] precios imposibles: ${dropped.length} avisos retirados ${JSON.stringify(priceDropSummary(dropped))}`);
      for (const item of dropped.slice(0, 10))
        console.log(`  ${item.key} US$${item.priceUsd}${item.median === null ? " (piso absoluto)" : ` vs mediana ${Math.round(item.median)} de su ${item.basis}`}`);
    }
    return kept;
  };
  const enrichedAll = enrichAll(stored, new Map());
  // Qué cuentas de Mercado Libre son de qué automotora, por los autos que comparten con su web: se
  // mide ANTES del dedupe, que justamente descarta a esos gemelos (classes/autos/contacts/accounts.ts).
  const dealerAccounts = inferDealerAccounts(enrichedAll);
  const accountSummary = new Map<string, number[]>();
  for (const account of dealerAccounts.values()) accountSummary.set(account.source, [...(accountSummary.get(account.source) ?? []), account.twins]);
  console.log(`[autos] cuentas de ML de automotoras: ${[...accountSummary].map(([source, twins]) => `${source}=${twins.length} (${twins.join("+")} gemelos)`).join(" ") || "ninguna"}`);
  let { kept: listings, duplicates } = dedupeAcrossSources(enrichedAll);
  const details = new Map(listings.filter(listing => listing.detail).map(listing => [listing.key, listing.detail!] as [string, CarDetail]));
  let analysis = analyzeCars(listings, { now, details, trimIndexes });

  const wantedMl = analysis.needsDetail.filter(key => key.startsWith("ml-"));
  if (!dryRun) {
    const wantedFb = analysis.needsDetail.filter(key => key.startsWith("fb-")).map(key => key.slice(3));
    await saveFbWanted(wantedFb, new Date().toISOString());
  }
  if (wantedMl.length && mlEnabled) {
    const byKey = new Map(listings.map(listing => [listing.key, listing]));
    const fetched = await fetchCarDetails(
      wantedMl.map(key => byKey.get(key)!).map(listing => ({ key: listing.key, permalink: listing.permalink })),
      { max: Number(process.env.AUTOS_DETAIL_MAX || (fast ? 120 : 400)), maxDurationMs: (fast ? 8 : 20) * 60_000 },
    );
    console.log(`[autos] advert pages: ${fetched.details.size} read, ${fetched.gone.length} gone, ${fetched.failed} failed`);
    if (!dryRun) await saveCarDetails(fetched, new Date().toISOString());
    const gone = new Set(fetched.gone);
    ({ kept: listings, duplicates } = dedupeAcrossSources(enrichAll(stored.filter(doc => !gone.has(doc.key)), fetched.details)));
    for (const [key, detail] of fetched.details) details.set(key, detail);
    analysis = analyzeCars(listings, { now, details, trimIndexes });
  }

  if (fbUnavailable) console.log(`[autos] facebook no disponibles fuera: ${fbUnavailable}`);

  // Los 0 km (classes/autos/newCars.ts): se leen con el mismo diccionario de versiones y el mismo
  // consenso de carrocería y tamaño, pero nunca entran en `listings`, así que no tocan cohortes,
  // oportunidades ni informe. Se leen acá porque teléfonos, repuestos y costos también los cubren.
  // Es un agregado: si falla, los usados salen igual y se conserva el catálogo 0 km anterior.
  let newCars: CarListing[] = [];
  let newDocs = 0;
  try {
    const startedAt = Date.now();
    const docs = newSnapshotFile ? storedFrom((JSON.parse(fs.readFileSync(newSnapshotFile, "utf8")) as CarHarvestResult).listings)
      : dryRun ? [] : await loadStoredNewCars(now);
    newDocs = docs.length;
    const own = new Map<string, ModelVersions>(newCarVersions(docs.map(doc => trimRowOf(doc)), vocabularies)
      .map(({ brandId, modelId, trims }) => [`${brandId}|${modelId}`, { trims, index: buildTrimIndex(trims) }]));
    const read = docs.map(doc => {
      const versions = own.get(modelKeyOf(doc)) ?? versionsOf(doc);
      return withNewCarDetail(enrich(doc, null, versions), doc.detail, versions.trims, versions.index);
    }).filter(listing => !IS_A_PART.test(fold(listing.title).trim()));
    const keys = new Set(read.map(listing => listing.key));
    newCars = describe(attachModelFuel([...listings, ...read])).filter(listing => keys.has(listing.key));
    if (docs.length) console.log(`[autos] 0 km leídos: ${newCars.length} de ${docs.length}, ${newCars.filter(car => car.detail).length} con ficha, ${Date.now() - startedAt} ms`);
  } catch (error) {
    console.error("[autos] no se pudieron leer los 0 km; los usados salen sin la comparación:", error);
    newCars = [];
  }

  // 5. Publication.
  const generatedAt = new Date().toISOString();
  const lastFull = dryRun ? null : await loadHarvestMeta("uy-cars-last-full");
  const lastRun = dryRun ? null : await loadHarvestMeta("uy-cars");
  const metas = new Map<CarSource, { lastOkAt: string | null; ok: boolean }>(dryRun
    ? sourceResults.map(result => {
      const record = sourceMetaRecord(result, null);
      return [result.source, { lastOkAt: record.lastOkAt, ok: record.ok }];
    })
    : [...(await loadSourceMetas())]);
  const mlMeta = (lastRun ?? (harvest ? { ok: harvest.failedPages === 0, lastOkAt: harvest.finishedAt } : null)) as { ok?: boolean; lastOkAt?: string | null } | null;
  if (mlMeta) metas.set("mercadolibre", { ok: mlMeta.ok === true, lastOkAt: mlMeta.lastOkAt ?? null });
  // Los teléfonos (classes/autos/contacts/build.ts): sólo de avisos que entran al catálogo. El catálogo
  // lleva la bandera; el número va a su propia colección, que se publica junto con el catálogo.
  const dealers = dryRun ? new Map(dealerRecords.map(record => [record.source, record] as const)) : await loadDealerContacts();
  const optOuts = dryRun ? new Set<string>() : await loadContactOptOuts();
  const freshCutoff = now.getTime() - CAR_CATALOG_FRESH_DAYS * 86_400_000;
  const contacts = buildCarContacts(
    [...listings, ...newCars].filter(listing => Date.parse(listing.lastSeen) >= freshCutoff), { now, dealers, optOuts, accounts: dealerAccounts });
  // Si ya se obtuvo el número del aviso con la sesión, se conserva antes de usar la sucursal.
  if (!dryRun) {
    const coveredContacts = new Set(contacts.map(contact => contact.key));
    const mlUrls = new Map(listings.filter(car => car.source === "mercadolibre" && Date.parse(car.lastSeen) >= freshCutoff)
      .map(car => [car.key, car.permalink] as const));
    for (const record of await loadMlContacts()) {
      const sourceUrl = mlUrls.get(record.key);
      if (record.source !== "mercadolibre" || record.origin !== "ml_session" || coveredContacts.has(record.key) || !sourceUrl) continue;
      // Si cambió el título puede cambiar el enlace. Sólo se conserva el contacto del mismo MLU.
      if (!sameMlCar(record.key, sourceUrl) || !sameMlCar(record.key, record.sourceUrl)) continue;
      const observed = Date.parse(record.observedAt);
      if (!Number.isFinite(observed) || now.getTime() - observed > CAR_CONTACT_MAX_AGE_DAYS * 86_400_000) continue;
      const phones = (record.phones || []).filter(phone => !optOuts.has(carContactHash(phone.value)));
      if (!phones.length) continue;
      contacts.push({ ...record, sourceUrl, phones });
      coveredContacts.add(record.key);
    }
  }
  // La sucursal se ofrece sólo si falta otro contacto. La misma marca que habilita el botón
  // de la ficha excluye la clave de la próxima cola de ML. No se guarda nada en carcontactml.
  if (mlEnabled && process.env.AUTOS_ML_BRANCHES_ENABLED !== "0") {
    const sites: DealerWeb[] = ["arispe", "silca"];
    if (sourceEnabled("fidocar")) sites.push("fidocar");
    const previous = dryRun ? [] : (await loadBranchSnapshots()).filter(s => sites.includes(s.dealer));
    const at = new Date();
    const { snapshots, changed } = analyzeOnly ? { snapshots: previous, changed: false }
      : await refreshBranchSites(previous, sites, at);
    if (changed && !dryRun) await saveBranchSnapshots(snapshots, at.toISOString());
    // Un usado se respalda sólo con usados, como siempre; a un 0 km lo respaldan los dos.
    const covered = new Set(contacts.map(c => c.key));
    const newKeys = new Set(newCars.map(car => car.key));
    const extra = [
      ...branchContacts(listings, snapshots, covered, optOuts, at),
      ...branchContacts([...listings, ...newCars], snapshots, covered, optOuts, at).filter(contact => newKeys.has(contact.key)),
    ];
    contacts.push(...extra);
    console.log(`[autos] sucursales ML: ${snapshots.reduce((n, s) => n + s.branches.length, 0)} locales, ${extra.length} avisos cubiertos`);
  }
  const contactKeys = new Set(contacts.map(contact => contact.key));
  const contactStats = contactSummary(contacts);
  console.log(`[autos] teléfonos: ${JSON.stringify(contactStats)}`);
  // Lo que los avisos declaran de patente y seguro, vigentes y pasados (classes/autos/declaredCosts.ts).
  const claims = await costClaims(listings, enrich, now, dryRun);
  const patente = buildPatenteIndex(claims);
  const costBase = buildCarCostBase(claims, patente);
  console.log(`[autos] costos declarados: ${claims.length} avisos; patente de ${patente.adverts} (${patente.sellers} vendedores, factor ${patente.factor}); seguro de ${costBase.insuranceAdverts}, por combustible ${JSON.stringify(costBase.insuranceFuel)}, por zona ${JSON.stringify(costBase.insuranceZone)}`);
  const markets = buildMarketSnapshots(listings, { now, generatedAt, freshDays: CAR_CATALOG_FRESH_DAYS, guide, patente });
  // Los que están baratos CON motivo declarado: otro tablero, otra cohorte (la limpia) y ninguna
  // pretensión de que sean oportunidades. Ver classes/autos/riskAnalyze.ts.
  const riskAnalysis = analyzeCarRisk(listings, { now });
  // El informe del mercado: agregados sobre los mismos avisos (classes/autos/report.ts).
  // Los retirados se piden aparte: `loadStoredCars` filtra `retiredAt: null`, y sin ellos la rotación
  // mediría sobre cero avisos. El bloque de riesgo sale del análisis para no publicar dos cifras.
  const retiredSpans = dryRun ? [] : await loadRetiredCarSpans(now);
  // Velocidad de venta (classes/autos/saleSpeed.ts): se entrena en cada corrida con los avisos de ML
  // de 120 días, vivos y retirados. Si falla, el catálogo sale sin el dato y la corrida sigue.
  let saleModel: SaleSpeedModel | null = null;
  if (!dryRun) {
    try {
      saleModel = fitSaleSpeed(await loadSaleSpeedObservations(now, usdUyu), now);
      console.log(`[autos] velocidad de venta: ${saleModel.observed} avisos observados, ${Math.round(saleModel.base * 100)} % se fue antes de 4 semanas, ${saleModel.models.size} modelos`);
    } catch (error) {
      console.warn(`[autos] velocidad de venta sin calcular: ${(error as Error).message}`);
    }
  }
  const report = buildCarReport(listings, stored, {
    now,
    maxYear,
    retired: retiredSpans,
    sale: saleModel ? { base: saleModel.base, observed: saleModel.observed } : null,
    risk: {
      adverts: riskAnalysis.stats.declared,
      share: riskAnalysis.stats.input ? Math.round((riskAnalysis.stats.declared / riskAnalysis.stats.input) * 1000) / 1000 : 0,
      byCategory: riskAnalysis.categories.map(category => ({ category: category.category, adverts: category.adverts })),
    },
  });
  const reportSnapshot = { version: 1 as const, generatedAt, usdUyu, data: report };
  // El asesor de compra (/que-auto-comprar-uruguay): los mismos avisos, una tabla por modelo, y la
  // caída típica calculada igual que la del informe para que las dos páginas digan el mismo número.
  const drops = report.models.map(model => model.annualDrop).filter((drop): drop is number => drop !== null);
  // Es un agregado de más: si falla, se avisa y la corrida sigue publicando catálogo e informe.
  let advisor: ReturnType<typeof buildCarAdvisor> | null = null;
  // Si leerlos falla, el asesor tampoco se arma (se conserva el anterior) y no hay calificación nueva.
  let partsRecords: CarPartsRecord[] = [];
  try {
    partsRecords = dryRun ? [] : await loadCarPartsRecords();
    advisor = buildCarAdvisor(listings, {
      maxYear,
      parts: partsRecords,
      typicalDrop: drops.length ? Math.round(quantile(drops, 0.5) * 1000) / 1000 : null,
      patente,
      costs: costBase,
    });
  } catch (error) {
    console.error("[autos] asesor falló; se conserva el snapshot anterior:", error);
  }
  // Qué auto conviene para revender (/mejores-autos-para-revender-uruguay). Otro agregado: si falla, se
  // conserva el anterior y la corrida sigue.
  let resale: ReturnType<typeof buildCarResale> | null = null;
  try {
    const startedAt = Date.now();
    resale = buildCarResale(listings, {
      now,
      maxYear,
      sale: saleModel,
      negotiationCut: report.negotiation.medianCut,
      risky: riskAnalysis.declaredKeys,
    });
    console.log(`[autos] reventa: ${resale.adverts} avisos, ${resale.models.length} modelos con curva, ` +
      `${resale.models.filter(model => model.both).length} con las dos cosas, ${resale.families.filter(family => family.price).length} familias con precio, ${Date.now() - startedAt} ms`);
  } catch (error) {
    console.error("[autos] reventa falló; se conserva el snapshot anterior:", error);
  }
  // Repuestos por modelo y año (classes/autos/repuestosGrade.ts): el detalle va a `carpartsreports` y un
  // resumen a cada aviso. Si falla, el catálogo sale sin el dato y se conservan los informes anteriores.
  let partsReports: Map<string, PublicCarPartsReport> | null = null;
  const partsByYear = new Map<string, PublicCarPartsGrade>();
  try {
    const startedAt = Date.now();
    const yearsOf = (cars: readonly CarListing[]): Map<string, number[]> => {
      const years = new Map<string, Set<number>>();
      for (const car of cars) if (car.marketSlug && car.year) years.set(car.marketSlug, (years.get(car.marketSlug) ?? new Set()).add(car.year));
      return new Map([...years].map(([slug, own]) => [slug, [...own]] as const));
    };
    const usedYears = yearsOf(listings);
    // El asesor sólo tiene modelos con usados: el índice de mantenimiento de los demás sale de su relevamiento.
    const onlyNew = partsIndex(partsRecords).byModel;
    partsReports = gradeModelYears(
      partsRecords,
      usedYears,
      new Map([
        ...[...onlyNew].filter(([slug]) => !usedYears.has(slug)).map(([slug, parts]) => [slug, parts.index] as const),
        ...(advisor?.models ?? []).map(model => [model.marketSlug, model.parts?.index ?? null] as const),
      ]),
      undefined,
      new Set([...electricModels(listings), ...[...electricModels(newCars)].filter(slug => !usedYears.has(slug))]),
      yearsOf(newCars),
    );
    for (const report of partsReports.values()) for (const year of report.years) partsByYear.set(`${report.marketSlug}|${year.year}`, year.grade);
    const graded = (cars: readonly CarListing[]): number => cars.filter(car => partsByYear.has(`${car.marketSlug}|${car.year}`)).length;
    console.log(`[autos] repuestos: ${partsReports.size} modelos calificados, ${graded(listings)} usados y ${graded(newCars)} 0 km con calificación, ${Date.now() - startedAt} ms`);
  } catch (error) {
    console.error("[autos] calificación de repuestos falló; se conservan los informes anteriores:", error);
    partsReports = null;
  }
  // El costo de tenerlo usa el consumo y los repuestos del modelo, que salen del asesor: por eso el
  // catálogo se arma después (classes/autos/ownership.ts).
  const fuelPrices = await fetchCarFuelPrices();
  if (!fuelPrices) console.warn("[autos] sin precios de combustible: el catálogo sale sin costo mensual");
  const ownershipOf = createOwnership({ patente, costs: costBase, fuel: fuelPrices, advisor });
  // Cuánto pagaría una automotora: lo medido en esta misma corrida (cohortes, premio de la automotora,
  // rebajas, rotación, repuestos y el descuento de los daños declarados) más tres supuestos declarados.
  const dealerOfferOf = createDealerOffer({
    markets,
    valuation: report.valuation,
    negotiation: report.negotiation,
    rotation: report.rotation,
    sellerGaps: report.sellerGaps,
    partsIndex: new Map((advisor?.models ?? []).flatMap(model =>
      model.parts?.index != null ? [[model.marketSlug, model.parts.index] as const] : [])),
    riskCategories: riskAnalysis.categories,
  });
  // Repuestos de su modelo y año, para un usado y para un 0 km.
  const partsOf = partsByYear.size ? (listing: CarListing): PublicCarPartsGrade | null => partsByYear.get(`${listing.marketSlug}|${listing.year}`) ?? null : undefined;
  // El puntaje de los dueños del modelo (sync_car_reviews.ts). Si no se puede leer, el catálogo sale sin él.
  const reviews = await loadReviewReports().then(reviewGrades).catch(error => {
    console.error("[autos] puntajes de dueños no disponibles; el catálogo sale sin ellos:", error);
    return null;
  });
  const reviewOf = reviews?.size ? (listing: CarListing): PublicCarReviewGrade | null => reviews.get(listing.marketSlug) ?? null : undefined;
  if (reviewOf) console.log(`[autos] puntaje de dueños: ${reviews!.size} modelos, ${listings.filter(listing => reviewOf(listing)).length} usados`);
  let newPrices: NewCarPrices | null = null;
  let newCatalog: ReturnType<typeof buildNewCarCatalog> | null = null;
  try {
    const startedAt = Date.now();
    if (newCars.length) {
      const read0km = (newSnapshotFile || dryRun ? null : await loadHarvestMeta(CAR_NEW_META_KEY)) as { finishedAt?: string; reportedTotal?: number | null } | null;
      newPrices = newCarPrices(foldNewCarCopies(newCars));
      newCatalog = buildNewCarCatalog(newCars, {
        contactKeys, partsOf, reviewOf, ownershipOf: listing => ownershipOf(listing, true),
        now, generatedAt, usdUyu, prices: newPrices, used: usedCarPrices(listings, now), lastReadAt: read0km?.finishedAt ?? null, reportedTotal: read0km?.reportedTotal ?? null,
      });
      const compared = listings.filter(listing => newPrices!.of(listing)).length;
      const withUsed = newCatalog.listings.filter(row => row.usedPrice).length;
      console.log(`[autos] 0 km: ${newCatalog.listings.length} de ${newDocs} avisos, ${newCatalog.meta.models.length} modelos (${newCatalog.meta.models.filter(model => model.used).length} con usado del mismo año), ` +
        `${compared} usados y ${withUsed} 0 km comparados, ${Date.now() - startedAt} ms`);
    }
  } catch (error) {
    console.error("[autos] 0 km falló; los usados salen sin la comparación y se conserva el catálogo 0 km anterior:", error);
    newPrices = null;
    newCatalog = null;
  }
  const catalog = buildCarCatalog(listings, analysis, {
    now, generatedAt, usdUyu, contactKeys, ownershipOf, dealerOfferOf,
    newPriceOf: newPrices?.of,
    saleSpeedOf: saleModel ? listing => saleSpeedOf(saleModel!, listing) : undefined,
    partsOf,
    reviewOf,
    lastFullReadAt: (lastFull?.lastOkAt as string | undefined) ?? (harvest?.mode === "full" ? harvest.finishedAt : null),
    lastReadAt: (lastRun?.finishedAt as string | undefined) ?? harvest?.finishedAt ?? null,
    reportedTotal: (lastFull?.reportedTotal as number | undefined) ?? harvest?.reportedTotal ?? null,
    sources: [],
  });
  const ranged = (rows: ReadonlyArray<{ fuel: string | null; ev?: { range: unknown } | null }>): string => {
    const own = rows.filter(row => row.fuel === "electrico");
    return `${own.filter(row => row.ev?.range).length} de ${own.length}`;
  };
  console.log(`[autos] eléctricos con autonomía: ${ranged(catalog.listings)} usados, ${ranged(newCatalog?.listings ?? [])} 0 km (${electric.size} modelos registrados)`);
  catalog.meta.sources = sourceCoverage(catalog.listings, duplicates, metas);
  const snapshot = buildOpportunitySnapshot(analysis, { generatedAt, usdUyu, ownershipOf });
  const riskSnapshot = buildRiskSnapshot(riskAnalysis, { generatedAt, usdUyu, ownershipOf });
  const advisorSnapshot = advisor ? { version: 1 as const, generatedAt, usdUyu, data: advisor } : null;
  const resaleSnapshot = resale ? { version: 1 as const, generatedAt, usdUyu, data: resale } : null;
  console.log(`[autos] catalog ${catalog.listings.length}, models ${markets.length}, opportunities ${snapshot.items.length}, duplicates ${JSON.stringify(duplicates)}`, JSON.stringify(analysis.stats));
  console.log(`[autos] informe: ${report.models.length} modelos con ${CAR_REPORT_POLICY.minimumAdverts}+ avisos, ` +
    `mediana US$ ${report.market.price.median}, ${report.depreciation.length} curvas de depreciación, ` +
    `automotora vs dueño ${report.sellerGaps.median === null ? "sin dato" : `${Math.round(report.sellerGaps.median * 100)}%`}, ` +
    `antes de 4 semanas ${report.rotation.earlyShare === null ? "sin medir" : `${Math.round(report.rotation.earlyShare * 100)} %`}`);
  if (advisor) console.log(`[autos] asesor: ${advisor.models.length} modelos, ${advisor.models.filter(model => model.parts?.index != null).length} con índice de repuestos`);
  console.log(`[autos] riesgo declarado ${riskAnalysis.stats.declared} avisos, ${riskAnalysis.stats.measured} con descuento medido`,
    JSON.stringify(riskAnalysis.categories.map(category => `${category.category}:${category.adverts}${category.medianGap === null ? "" : `/${Math.round(category.medianGap * 100)}%`}`)));
  console.log(`[autos] sources ${catalog.meta.sources.map(item => `${item.source}=${item.listings}`).join(" ")}`);

  if (reportFile) {
    const bySource = new Map<string, typeof catalog.listings>();
    for (const row of catalog.listings) bySource.set(row.source, [...(bySource.get(row.source) ?? []), row]);
    fs.writeFileSync(reportFile, JSON.stringify({
      dryRun, catalogMeta: catalog.meta, duplicates, contacts: contactStats, markets: markets.slice(0, 30), newCatalog, snapshot, riskSnapshot, reportSnapshot, advisorSnapshot, resaleSnapshot,
      samples: Object.fromEntries([...bySource].map(([source, rows]) => [source, rows.filter((_, index) => index % Math.max(1, Math.floor(rows.length / 20)) === 0).slice(0, 20)])),
    }, null, 2));
  }
  if (dryRun) return;

  const previousCatalog = await loadCatalogMeta();
  const catalogRefusal = collapseRefusal(previousCatalog?.listings, catalog.listings.length, "catálogo");
  if (catalogRefusal) console.warn(`[autos] ${catalogRefusal}`);
  else {
    await publishCarCatalog(catalog.listings, catalog.meta);
    if (markets.length) await publishCarMarkets(markets);
    else console.log("[autos] sin modelos con avisos frescos suficientes; se saltea la publicación de mercados");
  }
  let newPublished = false;
  if (newCatalog) {
    try {
      const refusal = collapseRefusal((await loadNewCatalogMeta())?.listings, newCatalog.listings.length, "catálogo 0 km");
      if (refusal) console.warn(`[autos] ${refusal}`);
      else {
        await publishNewCarCatalog(newCatalog.listings, newCatalog.meta);
        newPublished = true;
      }
    } catch (error) {
      console.error("[autos] no se pudo publicar el catálogo 0 km; se conserva el anterior:", error);
    }
  }
  // Los teléfonos, después de los dos catálogos: de cada uno que se reescribió, los de sus avisos; del que
  // se conservó, los que ya tenía. Si no, sus botones quedarían sin número.
  const rewritten = new Set([...(catalogRefusal ? [] : catalog.listings), ...(newPublished ? newCatalog!.listings : [])].map(row => row.key));
  const untouched = [...(catalogRefusal ? [CAR_CATALOG_COLLECTION] : []), ...(newPublished ? [] : [CAR_NEW_CATALOG_COLLECTION])];
  const keptKeys = await Promise.all(untouched.map(publishedCarKeys)).then(keys => keys.flat()).catch(error => {
    console.error("[autos] no se pudo leer un catálogo conservado; esta vez no se borra ningún teléfono:", error);
    return null;
  });
  const published = await publishCarContacts(contacts.filter(contact => rewritten.has(contact.key)), generatedAt, keptKeys);
  console.log(`[autos] teléfonos publicados ${published.written}, borrados ${published.removed}`);
  const previousStats = await loadOpportunityStats();
  const snapshotRefusal = collapseRefusal(previousStats?.input, snapshot.stats.input, "oportunidades");
  if (snapshotRefusal) console.warn(`[autos] ${snapshotRefusal}`);
  else await saveCarOpportunitySnapshot(snapshot);
  await saveCarRiskSnapshot(riskSnapshot);
  await saveCarReportSnapshot(reportSnapshot);
  // El asesor es un agregado más: una corrida flaca (catálogo rechazado) no lo reescribe, y si guardarlo
  // falla se avisa y la corrida termina igual, con su motivo de rechazo guardado.
  if (!advisorSnapshot || !advisorSnapshot.data.models.length || catalogRefusal) {
    console.warn("[autos] asesor sin publicar esta vez; se conserva el snapshot anterior");
  } else {
    try {
      await saveCarAdvisorSnapshot(advisorSnapshot);
    } catch (error) {
      console.error("[autos] no se pudo guardar el asesor; se conserva el anterior:", error);
    }
  }

  if (!resaleSnapshot || !resaleSnapshot.data.models.length || catalogRefusal) {
    console.warn("[autos] reventa sin publicar esta vez; se conserva el snapshot anterior");
  } else {
    try {
      await saveCarResaleSnapshot(resaleSnapshot);
    } catch (error) {
      console.error("[autos] no se pudo guardar la reventa; se conserva la anterior:", error);
    }
  }

  if (partsReports?.size && !catalogRefusal) {
    try {
      const saved = await saveCarPartsReports([...partsReports.values()]);
      console.log(`[autos] informes de repuestos guardados ${saved.written}, borrados ${saved.removed}`);
    } catch (error) {
      console.error("[autos] no se pudieron guardar los informes de repuestos; se conservan los anteriores:", error);
    }
  }

  // La fila entera de los que se vendieron o dejaron de publicarse, para `/autos-usados-uruguay/vendidos`
  // (docs/app/AVISOS_VENDIDOS.md). Se arma como la de un aviso vigente, con los vigentes al lado: el
  // consenso de su modelo, su costo y sus repuestos. Sin lo que sólo dice algo de un auto en venta.
  try {
    const startedAt = Date.now();
    const copiedAt = new Date();
    const closed = await readClosedNow("autos", copiedAt);
    const wanted = await wantedCopies("autos", CLOSED_COPIES_MAX, closed);
    if (wanted.length) {
      const read = (await loadCarsByKey(wanted)).map(doc => enrich(doc, doc.detail)).filter(listing => !IS_A_PART.test(fold(listing.title).trim()));
      const keys = new Set(read.map(listing => listing.key));
      const dated = dropImpossibleYears([...listings.filter(listing => !keys.has(listing.key)), ...read]).kept;
      const all = describe(attachReferences(attachModelFuel(dated), guide));
      const rows = dropImplausiblePrices(all).kept.filter(listing => keys.has(listing.key))
        .flatMap(listing => publicCarListing(listing, null, false, ownershipOf(listing), null, null, partsOf?.(listing) ?? null, null, reviewOf?.(listing) ?? null, advertOf(listing, usdUyu)) ?? []);
      console.log(`[autos] copias de cerrados ${JSON.stringify(await keepWanted("autos", wanted, rows, copiedAt))}, ${await stampCopies("autos", wanted, closed, copiedAt)} selladas, ${Date.now() - startedAt} ms`);
    }
  } catch (error) {
    console.error("[autos] no se pudieron copiar los avisos cerrados; se reintenta en la próxima corrida:", error);
  }

  const refusalText = [catalogRefusal, snapshotRefusal].filter((reason): reason is string => !!reason).join(" · ") || null;
  await saveRefusal(refusalText, generatedAt);
}

main()
  .then(async () => {
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(0);
  })
  .catch(async error => {
    console.error("[autos] failed:", error);
    if (appDbConfigured()) await appConnection().close().catch(() => undefined);
    process.exit(1);
  });
