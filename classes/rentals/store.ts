import { retainRentalAdvertiser } from "./advertiserRetention";
import { isRetiredRentalKey } from "./retiredKeys";
// Reading and writing the rental directory in the APP database.
//
// The one non-obvious rule lives in `mergeOffers`: a property row is the UNION of what every portal
// publishes, and a run only ever sees the portals that answered. So a fresh harvest replaces the
// offers of the sources that ran, keeps the offers of a source that was down, and forgets an offer
// only once the portal that published it has been up for `staleOfferDays` without showing it
// again. Without that rule an hourly "fast" run — which reads only today's adverts — would wipe
// every other portal's rows off every property it touched.
import { RentalListingModel } from "../models/RentalListing";
import {
  RENT_COHORT_FLOOR_UYU,
  RENT_PESOS_SUSPECT_UYU,
  correctStoredRentCurrencies,
  refreshStoredStayPriceFlags,
  type RentPriceCohorts,
  type RentPriceRow,
} from "./currency";
import { RentalMetaModel } from "../models/RentalMeta";
import { publicRentalTitle } from "./details";
import { inferPropertyType, looksLikeRentalAdvert, opensWithResidence } from "./normalize";
import { detachedRentalKey, partitionRentalOffers, propertyFromRentalOffers } from "./reconcile";
import { RENTAL_FULL_META_KEY, RENTAL_META_KEY, type RentalMeta, type RentalOffer, type RentalProperty, type RentalPropertyType, type RentalSource, type RentalTerm } from "./types";
import type { RentalAdvertFacts } from "../advertfacts";
import {
  advertFactsToday,
  combineFurnished,
  commonExpensesToday,
  furnishedFromText,
  gcFromTextEnabled,
  rentalTermsFromText,
  sameCommonExpenses,
  withCommonExpenses,
  type CommonExpensesState,
  type RentalTextFactsOptions,
} from "./textFacts";

const CHUNK = 400;

export interface RentalHistory {
  offerFirstSeen: Map<string, string>;
  propertyFirstSeen: Map<string, string>;
  /** `listingId -> property key`: how a property keeps its identity across runs (see dedupe.ts). */
  offerToProperty: Map<string, string>;
  /** Only this attributable advert may keep the old presentation URL after a split. */
  propertyCanonicalOffer: Map<string, string | null>;
}

/**
 * What the previous runs knew: the day each advert and each property was first seen. Losing it
 * would reset every "publicado hace N días" on the site to today.
 */
export async function loadRentalHistory(): Promise<RentalHistory> {
  const rows = (await RentalListingModel.find({})
    .select({ key: 1, title: 1, firstSeen: 1, "offers.listingId": 1, "offers.title": 1, "offers.firstSeen": 1, "offers.lastSeen": 1 })
    .lean()) as unknown as RentalHistoryRow[];
  return rentalHistoryFromRows(rows);
}

export interface RentalHistoryRow {
  key?: string | null;
  title?: string | null;
  firstSeen?: string | null;
  offers?: Array<{ listingId?: string | null; title?: string | null; firstSeen?: string | null; lastSeen?: string | null }>;
}

const historyDay = (value: unknown): string | null => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const timestamp = Date.parse(`${value}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === value ? value : null;
};

/**
 * Old copies of an advert can survive in several stored properties until a full cleanup sees it.
 * Mongo's natural row order is not identity evidence. Prefer the most recently observed offer,
 * then the oldest known property (its own firstSeen, not the advert's), then the key. Missing
 * dates stay unknown: they never become a fresh observation or an epoch-old property.
 */
export function rentalHistoryFromRows(rows: readonly RentalHistoryRow[]): RentalHistory {
  const offerFirstSeen = new Map<string, string>();
  const propertyFirstSeen = new Map<string, string>();
  const offerToProperty = new Map<string, string>();
  const owners = new Map<string, { key: string; lastSeen: string | null; firstSeen: string | null }>();
  for (const row of rows) {
    const key = typeof row.key === "string" ? row.key.trim() : "";
    const firstSeen = historyDay(row.firstSeen);
    if (key && firstSeen) propertyFirstSeen.set(key, firstSeen);
    for (const offer of row.offers || []) {
      if (!offer?.listingId) continue;
      const seen = historyDay(offer.firstSeen);
      const earliest = offerFirstSeen.get(offer.listingId);
      if (seen && (!earliest || seen < earliest)) offerFirstSeen.set(offer.listingId, seen);
      if (!key) continue;
      const lastSeen = historyDay(offer.lastSeen);
      const previous = owners.get(offer.listingId);
      const fresher = (lastSeen || "").localeCompare(previous?.lastSeen || "");
      // A valid firstSeen wins over unknown; otherwise prefer the earlier documented date.
      const older = (firstSeen || "9999-99-99").localeCompare(previous?.firstSeen || "9999-99-99");
      if (!previous || fresher > 0 || (fresher === 0 && (older < 0 || (older === 0 && key < previous.key)))) {
        owners.set(offer.listingId, { key, lastSeen, firstSeen });
      }
    }
  }
  for (const [listingId, owner] of owners) offerToProperty.set(listingId, owner.key);
  const propertyCanonicalOffer = new Map<string, string | null>();
  const titleIdentity = (value: unknown) => typeof value === "string" ? value.trim().toLowerCase().replace(/\s+/g, " ") : "";
  for (const row of rows) {
    const key = typeof row.key === "string" ? row.key.trim() : "";
    if (!key) continue;
    const title = titleIdentity(row.title);
    const candidates = new Set((row.offers || []).filter(offer => title && titleIdentity(offer.title) === title)
      .map(offer => offer.listingId).filter((id): id is string => typeof id === "string" && offerToProperty.get(id) === key));
    propertyCanonicalOffer.set(key, candidates.size === 1 ? [...candidates][0]! : null);
  }
  return { offerFirstSeen, propertyFirstSeen, offerToProperty, propertyCanonicalOffer };
}

export interface SaveContext {
  today: string;
  /** Runtime always supplies the current common conversion rate. */
  usdUyu?: number;
  /** Deterministic prior owner prevents a historical duplicate from being copied again. */
  offerOwners?: ReadonlyMap<string, string>;
  /** Sources that actually answered this run. A source that did not is never pruned. */
  okSources: Set<RentalSource>;
  /** How long an advert may go unseen (by a HEALTHY portal) before it is dropped. */
  staleOfferDays: number;
}

const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/**
 * Union of stored and fresh offers. Fresh always wins for the same advert; a stored advert survives
 * if its portal was down this run, or if a healthy portal simply has not re-shown it yet.
 */
export function mergeOffers(
  stored: RentalOffer[],
  fresh: RentalOffer[],
  context: SaveContext
): RentalOffer[] {
  const byId = new Map<string, RentalOffer>();
  for (const offer of stored) {
    const sourceRan = context.okSources.has(offer.source);
    const age = daysBetween(offer.lastSeen || context.today, context.today);
    if (sourceRan && age > context.staleOfferDays) continue;
    // An advert stored before titles were cleaned of phones is cleaned here, seen again or not.
    byId.set(offer.listingId, { ...offer, title: publicRentalTitle(offer.title) });
  }
  for (const offer of fresh) {
    // `null` NO es una negativa: es "esta corrida no preguntó".
    //
    // La corrida RAPIDA no hace la pasada de mascotas de MercadoLibre —es una consulta aparte y
    // sólo corre en la completa— asi que trae los mismos avisos con `petsAllowed: null`, y acá lo
    // fresco pisa a lo guardado por listingId.
    //
    // El alcance, medido y no supuesto: la rapida lee lo recien publicado, asi que de las 1.246
    // propiedades con oferta de ML marcada, las expuestas en una corrida dada son las pocas que esa
    // franja vuelve a ver (2 publicadas hoy, 4 con freshAt de hoy al medirlo). Chico por corrida,
    // pero se come justo lo mas nuevo —lo que mas se busca— y se repite cada hora hasta que la
    // corrida completa de las 04:52 lo repone. Y no avisa: el campo vuelve a null y el filtro
    // devuelve menos, no un error.
    const previo = byId.get(offer.listingId);
    const enriched = retainRentalAdvertiser(previo, offer);
    if (previo?.petsAllowed === true && offer.petsAllowed !== true) {
      byId.set(offer.listingId, { ...enriched, petsAllowed: true });
      continue;
    }
    byId.set(offer.listingId, enriched);
  }

  // Similarity decides grouping, never whether an otherwise live advert survives.
  return [...byId.values()].sort((a, b) => a.priceUyu - b.priceUyu || a.listingId.localeCompare(b.listingId));
}

/** Re-derives the fields that are a function of the offers, after a merge changed them. */
export function recomputeFromOffers(property: RentalProperty, offers: RentalOffer[]): RentalProperty {
  return propertyFromRentalOffers(property.key, offers, 0, property);
}

export interface RentalWritePlan {
  emptied: number;
  separated: number;
  assigned: RentalProperty[];
}

/** Read-only planning also powers an inspectable historical repair before its first write. */
export async function planRentalPropertyUpdates(
  properties: RentalProperty[],
  context: SaveContext
): Promise<RentalWritePlan> {
  if (properties.some(property => isRetiredRentalKey(property.key))) {
    throw new Error("[rentals] a retired URL cannot receive adverts");
  }
  const assignedTo = new Map<string, string>();
  for (const property of properties) {
    for (const offer of property.offers) {
      const owner = assignedTo.get(offer.listingId);
      if (owner && owner !== property.key) throw new Error("[rentals] incoming advert has two owners");
      assignedTo.set(offer.listingId, property.key);
    }
  }
  const planned = new Map<string, RentalProperty>();
  let emptied = 0;
  let separated = 0;
  const incomingKeys = new Set(properties.map(property => property.key));
  // Plan every update before writing: a detached advert must never overwrite another unit.
  for (let index = 0; index < properties.length; index += CHUNK) {
    const batch = properties.slice(index, index + CHUNK);
    const storedRows = await RentalListingModel.find({ key: { $in: batch.map(property => property.key) } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 }).lean() as unknown as RentalProperty[];
    const stored = new Map(storedRows.map(row => [row.key, row]));
    for (const property of batch) {
      const previous = stored.get(property.key);
      const kept = (previous?.offers || []).filter(offer => {
        const owner = assignedTo.get(offer.listingId);
        if (owner) return owner === property.key;
        const previousOwner = context.offerOwners?.get(offer.listingId);
        return !previousOwner || previousOwner === property.key;
      });
      const all = mergeOffers(kept, property.offers, context);
      const groups = partitionRentalOffers(all, context.usdUyu || 0);
      if (!groups.length) { emptied++; continue; }
      const firstFreshId = property.offers.find(offer => offer.title === property.title)?.listingId
        || property.offers[0]?.listingId;
      const primary = groups.find(group => group.some(offer => offer.listingId === firstFreshId)) || groups[0]!;
      for (const group of groups) {
        const key = group === primary ? property.key : detachedRentalKey(group[0]!);
        if (group !== primary && incomingKeys.has(key)) throw new Error("[rentals] detached key collides with incoming property");
        const former = planned.get(key);
        if (former && JSON.stringify(former.offers) !== JSON.stringify(group)) {
          throw new Error("[rentals] inconsistent duplicate assignment in write plan");
        }
        const row = propertyFromRentalOffers(key, group, context.usdUyu || 0,
          group === primary ? property : previous);
        planned.set(key, row);
        if (group !== primary) separated++;
      }
    }
  }
  const assigned = [...planned.values()];
  const detached = assigned.filter(property => !incomingKeys.has(property.key));
  for (let index = 0; index < detached.length; index += CHUNK) {
    const batch = detached.slice(index, index + CHUNK);
    const existing = await RentalListingModel.find({ key: { $in: batch.map(row => row.key) } })
      .select({ key: 1, "offers.listingId": 1 }).lean() as unknown as RentalProperty[];
    for (const old of existing) {
      const targetIds = new Set(planned.get(old.key)!.offers.map(offer => offer.listingId));
      if (old.offers.some(offer => !targetIds.has(offer.listingId))) {
        throw new Error("[rentals] detached key already belongs to another advert; nothing written");
      }
    }
  }
  return { emptied, separated, assigned };
}

export async function writeRentalPropertyPlan(plan: RentalWritePlan): Promise<number> {
  // Check the entire plan before its first chunk; a later invalid row must not leave partial writes.
  if (plan.assigned.some(property => isRetiredRentalKey(property.key))) {
    throw new Error("[rentals] a retired URL cannot receive adverts");
  }
  for (let index = 0; index < plan.assigned.length; index += CHUNK) {
    const operations = [];
    for (const row of plan.assigned.slice(index, index + CHUNK)) {
      // Mongoose may mutate timestamps and cast nested fields. Keep the reviewed plan isolated
      // from the driver's update object, including the original per-offer evidence.
      operations.push({
        updateOne: { filter: { key: row.key }, update: { $set: { ...structuredClone(row) } }, upsert: true },
      });
    }
    if (operations.length) await RentalListingModel.bulkWrite(operations, { ordered: false });
  }
  return plan.assigned.length;
}

export async function saveRentalProperties(properties: RentalProperty[], context: SaveContext) {
  const plan = await planRentalPropertyUpdates(properties, context);
  const written = await writeRentalPropertyPlan(plan);
  return { ...plan, written };
}

/**
 * Saca cada aviso de TODA fila que ya no sea su dueña.
 *
 * `saveRentalProperties` limpia las filas que la corrida escribe, y eso no alcanza: cuando el
 * agrupamiento deja de unir dos avisos, la fila vieja puede no volver a producirse nunca más, así
 * que nadie la toca y se queda con su copia hasta vencer por días. Medido el 2026-09-03 después
 * de la primera corrida con los tres arreglos: **2.707 avisos vivían en más de una fila**, y sólo
 * 9 filas tenían un conjunto fresco incoherente por sí mismo. O sea que el agrupamiento del día ya
 * estaba bien y lo que ensuciaba el directorio eran las copias viejas.
 *
 * Acts only on positive assignments, including a partial run: absence never removes an advert.
 * A newly assigned advert must stop appearing under its obsolete owner immediately.
 *
 * Una fila que se queda sin ofertas se borra: una propiedad sin un solo aviso no es una propiedad.
 */
export async function dropReassignedOffers(
  properties: RentalProperty[]
): Promise<{ cleaned: number; removed: number; deleted: number }> {
  const owner = new Map<string, string>();
  for (const property of properties) {
    for (const offer of property.offers) owner.set(offer.listingId, property.key);
  }
  if (!owner.size) return { cleaned: 0, removed: 0, deleted: 0 };

  let cleaned = 0;
  let removed = 0;
  let deleted = 0;
  // Sin `_id` ni los campos que administra mongoose.
  //
  // NO es que sin esto falle: lo escribí creyendo que sí y la corrida del 2026-09-04 lo desmintió
  // —barrió 1.015 filas sin un solo error—. MongoDB rechaza MODIFICAR `_id`, y volver a
  // escribirle el mismo valor no lo modifica. La proyección se queda igual por lo que sí es cierto:
  // son 16.000 documentos que se leen enteros, y traer campos que se van a reescribir con el mismo
  // valor es tráfico y memoria al pedo.
  const cursor = RentalListingModel.find({}, { _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
    .lean()
    .cursor();
  // Sin anotar y sin reasignar, igual que en `saveRentalProperties`.
  //
  // No es descuido: anotarlo rompe el build. Los tipos de mongoose exigen para `$set` un objeto de
  // rutas con punto (`offers.0.title`), que un `RentalProperty` entero no satisface, y el `tsc` de
  // esta máquina no lo reproduce —resuelve otra versión de los tipos— así que el error sólo aparece
  // al compilar en el servidor. El array vacío sin anotación deja que TS lo infiera del uso, que es
  // lo que viene compilando ahí desde siempre. Se vacía con `splice(0)` al escribir, porque
  // reasignarlo también rompería la inferencia.
  const operations = [];

  const flush = async (): Promise<void> => {
    if (!operations.length) return;
    // `splice(0)` y no vaciar después: pasarle el array y limpiarlo a continuación deja a quien lo
    // recibió con la lista vacía, porque es la MISMA referencia. En producción no se nota —el await
    // termina antes— pero es la clase de aliasing que muerde más tarde, y acá lo destapó un test.
    await RentalListingModel.bulkWrite(operations.splice(0), { ordered: false });
  };

  for await (const raw of cursor) {
    const row = raw as unknown as RentalProperty;
    const offers = row.offers || [];
    const kept = offers.filter((offer) => {
      const now = owner.get(offer.listingId);
      return !now || now === row.key;
    });
    if (kept.length === offers.length) continue;

    cleaned++;
    removed += offers.length - kept.length;
    if (!kept.length) {
      deleted++;
      operations.push({ deleteOne: { filter: { key: row.key } } });
    } else {
      operations.push({
        updateOne: { filter: { key: row.key }, update: { $set: recomputeFromOffers(row, kept) } },
      });
    }
    if (operations.length >= CHUNK) await flush();
  }
  await flush();

  return { cleaned, removed, deleted };
}

/**
 * Drops properties nobody has published for `days`. Only ever called after a FULL run: a fast run
 * reads a slice of the market, and "not in this slice" says nothing about whether a flat is still
 * for rent.
 */
/**
 * Re-reads the type of stored adverts with today's title rules. Marketplace's type is a pure function
 * of the title (sources/facebook.ts), so this is exactly what a fresh read would store — but the
 * browser only re-reads a slice (2.155 of 7.025 on 2026-10-08), and until then "2 habitaciones 1 baño
 * Casa" stayed a room: two thirds of the public `habitacion` type were whole homes. On every portal,
 * a title that opens with a residence of beds is a room whatever the menu said.
 */
export async function retypeStoredRentalOffers(): Promise<{ offers: number; properties: number }> {
  const slim = await RentalListingModel.find({})
    .select({ _id: 0, key: 1, "offers.source": 1, "offers.title": 1, "offers.identity.propertyType": 1 })
    .lean() as unknown as Array<{ key: string; offers?: Array<{ source: string; title?: string; identity?: { propertyType?: string } }> }>;
  // Facebook's whole type comes from the title; on every portal a title that opens with a
  // residence of beds outranks the menu the seller picked ("Residencia Estudiantil" filed as a house).
  const typeToday = (offer: { source: string; title?: string; identity?: { propertyType?: string } }): string | undefined =>
    offer.source === "facebook" ? inferPropertyType(String(offer.title || ""))
      : opensWithResidence(String(offer.title || "")) ? "habitacion" : offer.identity?.propertyType;
  const stale = (offer: { source: string; title?: string; identity?: { propertyType?: string } }) =>
    !!offer.identity?.propertyType && offer.identity.propertyType !== typeToday(offer);
  const affected = slim.filter((row) => (row.offers || []).some(stale));
  let offers = 0;
  const operations = [];
  for (let index = 0; index < affected.length; index += CHUNK) {
    const rows = await RentalListingModel.find({ key: { $in: affected.slice(index, index + CHUNK).map((row) => row.key) } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean() as unknown as RentalProperty[];
    for (const property of rows) {
      if (isRetiredRentalKey(property.key)) continue;
      let changed = 0;
      const next = property.offers.map((offer) => {
        if (!stale(offer) || !offer.identity) return offer;
        changed++;
        return { ...offer, identity: { ...offer.identity, propertyType: typeToday(offer) as RentalPropertyType } };
      });
      if (!changed) continue;
      offers += changed;
      const row = recomputeFromOffers(property, next);
      operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
    }
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return { offers, properties: operations.length };
}

type TextFactsOffer = Pick<RentalOffer, "source" | "title" | "furnished" | "furnishedPortal" | "terms" | "advert" | "details" | "identity" |
  "price" | "currency" | "commonExpenses" | "commonExpensesCurrency" | "commonExpensesSource">;

/** The offer's furniture, periods and (text) gastos comunes as today's rules read its own words (textFacts.ts). */
export function textFactsToday(offer: TextFactsOffer, options: RentalTextFactsOptions = {}): {
  furnished: boolean | null; furnishedPortal: boolean | undefined; terms: RentalTerm[]; advert: RentalAdvertFacts | null; expenses: CommonExpensesState | null;
} {
  const description = offer.details?.description || offer.identity?.description || "";
  // Before 2026-10-09 only InfoCasas' structured facility ever set `furnished`, so a stored `true`
  // without the separate field is that facility.
  const portal = typeof offer.furnishedPortal === "boolean"
    ? offer.furnishedPortal
    : offer.source === "infocasas" ? offer.furnished === true : undefined;
  return {
    furnished: combineFurnished(portal, furnishedFromText(String(offer.title || ""), description)),
    furnishedPortal: portal,
    terms: rentalTermsFromText(String(offer.title || ""), description),
    advert: advertFactsToday(String(offer.title || ""), description, offer.identity?.propertyType),
    // A portal's own figure comes back null here: it is not this rule's to move.
    expenses: commonExpensesToday(offer, options),
  };
}

const sameTerms = (a: readonly RentalTerm[] | undefined, b: readonly RentalTerm[]): boolean =>
  (a ?? []).join() === b.join();

const sameAdvert = (a: RentalAdvertFacts | null | undefined, b: RentalAdvertFacts | null): boolean =>
  a && b
    ? a.says.join() === b.says.join() && a.terms.contractMonths === b.terms.contractMonths && a.terms.depositMonths === b.terms.depositMonths
    : !a && !b;

/** Whether today's rules read a stored advert differently from how it is stored. */
export function textFactsStale(offer: TextFactsOffer, options: RentalTextFactsOptions = {}): boolean {
  const today = textFactsToday(offer, options);
  return (offer.furnished ?? null) !== today.furnished || offer.furnishedPortal !== today.furnishedPortal ||
    !sameTerms(offer.terms, today.terms) || !sameAdvert(offer.advert, today.advert) || (today.expenses !== null && !sameCommonExpenses(offer, today.expenses));
}

/** The stored advert rewritten with today's reading of its own words. */
export function withTodaysTextFacts(offer: RentalOffer, options: RentalTextFactsOptions = {}): RentalOffer {
  const today = textFactsToday(offer, options);
  const { furnishedPortal: _drop, terms: _terms, advert: _advert, ...rest } = offer;
  const next: RentalOffer = {
    ...rest,
    furnished: today.furnished,
    ...(typeof today.furnishedPortal === "boolean" ? { furnishedPortal: today.furnishedPortal } : {}),
    ...(today.terms.length ? { terms: today.terms } : {}),
    ...(today.advert ? { advert: today.advert } : {}),
  };
  return today.expenses ? withCommonExpenses(next, today.expenses) : next;
}

/**
 * Re-reads furniture, contract period and the gastos comunes a description states on every stored
 * advert with today's rules. A fresh read applies them on the way in (sources/index.ts), but the
 * partial portals only re-read a slice, and the reader's filter has to find the home whatever day it
 * was last read. Streams the rows (the descriptions are heavy) and loads and writes only the few
 * that change. `usdUyu` is the run's rate, for the gastos comunes band (textFacts.ts).
 */
export async function refreshStoredRentalTextFacts(options: RentalTextFactsOptions = {}): Promise<{ offers: number; properties: number }> {
  // Read once for the whole sweep: every advert is judged by the same rule.
  const rules: RentalTextFactsOptions = { ...options, gcFromText: options.gcFromText ?? gcFromTextEnabled() };
  const cursor = RentalListingModel.find({})
    .select({
      _id: 0, key: 1, "offers.source": 1, "offers.title": 1, "offers.furnished": 1, "offers.furnishedPortal": 1,
      "offers.terms": 1, "offers.advert": 1, "offers.details.description": 1, "offers.identity.description": 1,
      "offers.identity.propertyType": 1,
      "offers.price": 1, "offers.currency": 1, "offers.commonExpenses": 1, "offers.commonExpensesCurrency": 1,
      "offers.commonExpensesSource": 1,
    })
    .lean()
    .cursor({ batchSize: 500 }) as AsyncIterable<{ key: string; offers?: TextFactsOffer[] }>;
  const stale = (offer: TextFactsOffer): boolean => textFactsStale(offer, rules);
  const affected: string[] = [];
  for await (const row of cursor) {
    if ((row.offers || []).some(stale)) affected.push(row.key);
  }
  let offers = 0;
  const operations = [];
  for (let index = 0; index < affected.length; index += CHUNK) {
    const rows = await RentalListingModel.find({ key: { $in: affected.slice(index, index + CHUNK) } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean() as unknown as RentalProperty[];
    for (const property of rows) {
      if (isRetiredRentalKey(property.key)) continue;
      let changed = 0;
      const next = property.offers.map((offer) => {
        if (!stale(offer)) return offer;
        changed++;
        return withTodaysTextFacts(offer, rules);
      });
      if (!changed) continue;
      offers += changed;
      const row = recomputeFromOffers(property, next);
      operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
    }
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return { offers, properties: operations.length };
}

/**
 * Takes out stored adverts the CURRENT advert filter rejects: a season ("Alquiler de verano"), a
 * stay priced per night, a castle you hire for a birthday. A full harvest drops them on read, but a
 * partial portal never expires what it did not see, so they kept showing until their 10 days ran
 * out. This is a positive reading of the advert's own title, not absence. A property left with no
 * advert is deleted, as the stale prune would do ten days later.
 */
export async function dropRejectedStoredRentals(): Promise<{ offers: number; properties: number; deleted: number }> {
  const slim = await RentalListingModel.find({})
    .select({ _id: 0, key: 1, "offers.listingId": 1, "offers.title": 1 })
    .lean() as unknown as Array<{ key: string; offers?: Array<{ listingId: string; title?: string }> }>;
  const affected = slim.filter((row) => (row.offers || []).some((offer) => !looksLikeRentalAdvert(String(offer.title || ""))));
  let offers = 0;
  let deleted = 0;
  const operations = [];
  for (let index = 0; index < affected.length; index += CHUNK) {
    const keys = affected.slice(index, index + CHUNK).map((row) => row.key);
    const rows = await RentalListingModel.find({ key: { $in: keys } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean() as unknown as RentalProperty[];
    for (const property of rows) {
      if (isRetiredRentalKey(property.key)) continue;
      const kept = property.offers.filter((offer) => looksLikeRentalAdvert(String(offer.title || "")));
      offers += property.offers.length - kept.length;
      if (!kept.length) {
        operations.push({ deleteOne: { filter: { key: property.key } } });
        deleted++;
        continue;
      }
      const row = recomputeFromOffers(property, kept);
      operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
    }
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return { offers, properties: operations.length, deleted };
}

/**
 * The stored properties with a Facebook advert Facebook no longer offers (sold, reserved, paused or
 * removed: classes/fbphotos/unavailable.ts). Whole rows, since the caller records their departure.
 */
export async function loadRentalsWithOffers(match: (offer: RentalOffer) => boolean): Promise<RentalProperty[]> {
  const slim = await RentalListingModel.find({ "offers.source": "facebook" })
    .select({ _id: 0, key: 1, "offers.source": 1, "offers.listingId": 1, "offers.url": 1 })
    .lean() as unknown as RentalProperty[];
  const keys = slim.filter((row) => (row.offers || []).some(match)).map((row) => row.key);
  const out: RentalProperty[] = [];
  for (let index = 0; index < keys.length; index += CHUNK) {
    out.push(...await RentalListingModel.find({ key: { $in: keys.slice(index, index + CHUNK) } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean() as unknown as RentalProperty[]);
  }
  return out;
}

/** Takes those adverts out of their properties, and out goes the property that has no other. */
export async function dropStoredRentalOffers(properties: readonly RentalProperty[], match: (offer: RentalOffer) => boolean): Promise<{ offers: number; properties: number; deleted: number }> {
  let offers = 0;
  let deleted = 0;
  const operations = [];
  for (const property of properties) {
    const kept = property.offers.filter((offer) => !match(offer));
    if (kept.length === property.offers.length) continue;
    offers += property.offers.length - kept.length;
    if (!kept.length) {
      operations.push({ deleteOne: { filter: { key: property.key } } });
      deleted++;
      continue;
    }
    const row = recomputeFromOffers(property, kept);
    operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return { offers, properties: operations.length, deleted };
}

export async function pruneStaleRentals(today: string, days: number): Promise<number> {
  const cutoff = new Date(Date.parse(`${today}T00:00:00Z`) - days * 86_400_000).toISOString().slice(0, 10);
  const result = await RentalListingModel.deleteMany({ lastSeen: { $lt: cutoff } });
  return result?.deletedCount ?? 0;
}

/**
 * Re-reads, against the zone's market, the peso prices of adverts this run did not see again
 * (currency.ts). Bounded by construction: only rows with a UYU advert under the suspect ceiling.
 * Idempotent: a corrected advert is USD and marked, so it never matches again.
 */
/**
 * Sets and clears the per-night flag (currency.ts) on every stored advert. A slim read of all rows
 * finds the few whose flag changes; only those are loaded whole and written.
 */
export async function refreshStoredRentalStayFlags(cohorts: RentPriceCohorts, usdUyu: number): Promise<{ offers: number; properties: number }> {
  if (!(usdUyu > 0) || !cohorts.size) return { offers: 0, properties: 0 };
  const slim = await RentalListingModel.find({})
    .select({
      _id: 0, key: 1, title: 1, propertyType: 1, department: 1, neighborhood: 1, bedrooms: 1,
      "offers.listingId": 1, "offers.source": 1, "offers.title": 1, "offers.price": 1, "offers.currency": 1,
      "offers.stayPriceSuspect": 1, "offers.identity.propertyType": 1, "offers.identity.department": 1,
      "offers.identity.neighborhood": 1, "offers.identity.bedrooms": 1,
    })
    .lean() as unknown as RentalProperty[];
  // The slim read has no descriptions, so it over-selects; the whole row decides. Rows already flagged
  // are always re-read, so a flag can also be taken off.
  const affected = slim.filter((row) => Array.isArray(row.offers) && (
    row.offers.some((offer) => offer.stayPriceSuspect === true) ||
    refreshStoredStayPriceFlags(row, cohorts, usdUyu).changed > 0
  ));
  let offers = 0;
  const operations = [];
  for (let index = 0; index < affected.length; index += CHUNK) {
    const rows = await RentalListingModel.find({ key: { $in: affected.slice(index, index + CHUNK).map((row) => row.key) } })
      .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
      .lean() as unknown as RentalProperty[];
    for (const property of rows) {
      if (isRetiredRentalKey(property.key)) continue;
      const refreshed = refreshStoredStayPriceFlags(property, cohorts, usdUyu);
      if (!refreshed.changed) continue;
      offers += refreshed.changed;
      const row = recomputeFromOffers(property, refreshed.offers);
      operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
    }
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return { offers, properties: operations.length };
}

export async function correctStoredRentalCurrencies(cohorts: RentPriceCohorts, usdUyu: number): Promise<number> {
  if (!(usdUyu > 0) || !cohorts.size) return 0;
  const rows = await RentalListingModel.find({
    offers: { $elemMatch: { currency: "UYU", price: { $lt: RENT_PESOS_SUSPECT_UYU }, currencyInferred: { $ne: true } } },
  })
    .select({ _id: 0, __v: 0, createdAt: 0, updatedAt: 0 })
    .lean() as unknown as RentalProperty[];
  const operations = [];
  for (const property of rows) {
    if (isRetiredRentalKey(property.key)) continue;
    const { offers, corrected } = correctStoredRentCurrencies(property, cohorts, usdUyu);
    if (!corrected) continue;
    const row = recomputeFromOffers(property, offers);
    operations.push({ updateOne: { filter: { key: property.key }, update: { $set: { ...structuredClone(row) } } } });
  }
  for (let index = 0; index < operations.length; index += CHUNK) {
    await RentalListingModel.bulkWrite(operations.slice(index, index + CHUNK), { ordered: false });
  }
  return operations.length;
}

export async function countRentals(): Promise<number> {
  return RentalListingModel.countDocuments({});
}

/**
 * The published home market, for reading misread currencies against it (currency.ts). Only homes
 * seen in the last `days` and priced where a peso home can be: what a currency fix must agree with,
 * not what it is fixing.
 */
export async function loadRentPriceRows(days = 10): Promise<RentPriceRow[]> {
  const cutoff = new Date(Date.now() - days * 86_400_000).toISOString().slice(0, 10);
  return RentalListingModel.find({
    lastSeen: { $gte: cutoff },
    propertyType: { $in: ["casa", "apartamento"] },
    priceUyu: { $gte: RENT_COHORT_FLOOR_UYU },
  })
    .select({ _id: 0, department: 1, neighborhood: 1, bedrooms: 1, priceUyu: 1 })
    .lean<RentPriceRow[]>();
}

/**
 * Carries each portal's last good run and the start of its failing streak from the previous run
 * summary. The VPS flushes every pm2 log once an hour, so a run's console output is gone before
 * anyone reads it; on 2026-09-12 "since when is Facebook failing?" took an aggregation over 60k
 * listings. Summaries written before this field existed still date the streak by their own run.
 */
export function carrySourceHistory(
  meta: RentalMeta, previous: Pick<RentalMeta, "generatedAt" | "sources"> | null,
): RentalMeta {
  const before = new Map((previous?.sources ?? []).map((source) => [source.key, source]));
  return {
    ...meta,
    sources: meta.sources.map(({ lastOkAt: _lastOkAt, failingSince: _failingSince, ...source }) => {
      if (source.ok) return { ...source, lastOkAt: meta.generatedAt };
      const prior = before.get(source.key);
      const lastOkAt = prior?.lastOkAt ?? (prior?.ok ? previous!.generatedAt : undefined);
      const failingSince = prior && !prior.ok ? prior.failingSince ?? previous!.generatedAt : meta.generatedAt;
      return { ...source, ...(lastOkAt ? { lastOkAt } : {}), failingSince };
    }),
  };
}

export async function saveRentalMeta(meta: RentalMeta): Promise<void> {
  // Hourly top-ups are deliberately partial. Their small counts must not erase the evidence
  // needed to diagnose a daily pagination cut or a portal outage. No extra public endpoint.
  if (meta.mode === "full") {
    await RentalMetaModel.updateOne(
      { key: RENTAL_FULL_META_KEY },
      { $set: { ...meta, key: RENTAL_FULL_META_KEY } },
      { upsert: true },
    );
  }
  // `recent` (each source's last full runs) is the yardstick of the daily guard and belongs to the
  // document above only: the app serves this one to the directory page.
  const published: RentalMeta = { ...meta, sources: meta.sources.map(({ recent: _recent, ...source }) => source) };
  await RentalMetaModel.updateOne({ key: RENTAL_META_KEY }, { $set: published }, { upsert: true });
}

export async function loadRentalMeta(): Promise<RentalMeta | null> {
  return RentalMetaModel.findOne({ key: RENTAL_META_KEY }).lean() as unknown as Promise<RentalMeta | null>;
}

/** The summary of the last FULL run that was saved (the hourly slices never overwrite it). */
export async function loadLastFullRentalMeta(): Promise<RentalMeta | null> {
  return RentalMetaModel.findOne({ key: RENTAL_FULL_META_KEY }).lean() as unknown as Promise<RentalMeta | null>;
}
