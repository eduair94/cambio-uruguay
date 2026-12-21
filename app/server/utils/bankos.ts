// Server-only Bankos data layer: fetch the live discount map, cache it in memory, and fall back to
// the backend-written snapshot (`bankossnapshots`) when the live API is down. Credentials are the
// ones baked into the public app bundle (overridable by env); they are not user secrets.
import crypto from 'node:crypto'
import { connectDb } from './db'
import { BankosSnapshotModel, type BankosSnapshotDoc } from '../models/BankosSnapshot'
import { getKinguiSource } from './kinguiCatalog'
import {
  BANKOS_BANK_BY_ID,
  BANKOS_CARDS,
  daysForMatchedKinds,
  type BankosItem,
  type DiscountSourcesState,
} from '../../utils/bankos'
import {
  emptyMergeStats,
  mergeDiscountSources,
  sourceProducts,
  type CatalogData,
  type DiscountOffer,
  type MergeStats,
  type SourceProductRow,
} from '../../utils/discountCatalog'
import {
  capPhrase,
  ownLogoUrl,
  type BrandFacts,
  type BrandOfferDetail,
  type BrandOffersIssuer,
  type CompactOffer,
} from '../../utils/discountOffers'

const BASE = process.env.NUXT_BANKOS_API_BASE || 'https://bankos-backend.onrender.com/api'
const API_KEY = process.env.NUXT_BANKOS_API_KEY || '119524fa7c27f24fc6ac040a319fbe7f'
const SECRET = process.env.NUXT_BANKOS_APP_SECRET || '2eb73b9633fbd9ef2ae77f2e426c712f'
/**
 * The upstream wants the WHOLE card object, not just its bankId.
 *
 * Measured against the live API: `{bankId:'clubelpais'}` returns 0 brands, while the full card
 * `{id:'clubelpais_debit', name, bankId, type:'debit'}` returns 173 (Mercado Pago 10, Prex 3).
 * Sending bare ids silently dropped three issuers from the map and reported them as "no discounts".
 */
const ALL_CARDS_PAYLOAD = BANKOS_CARDS.map(c => ({
  id: c.id,
  name: c.name,
  bankId: c.bankId,
  type: c.type,
}))

/**
 * La forma de Bankos, con los campos que agrega la segunda fuente (todos opcionales): lo que
 * devuelve Bankos solo cumple este tipo tal cual.
 */
type RawData = CatalogData

export interface RawCatalog {
  data: RawData
  /** Where the underlying data came from this fetch. */
  baseSource: 'live' | 'snapshot'
  generatedAt: string | null
}

const TTL_MS = 30 * 60 * 1000 // one live pull serves everyone for 30 min (payload is ~1.9 MB)
let cache: { catalog: RawCatalog; ts: number } | null = null

function signHeaders(path: string): Record<string, string> {
  const nonce = crypto.randomUUID()
  const signature = crypto
    .createHmac('sha256', SECRET)
    .update(nonce + path)
    .digest('hex')
  return {
    'X-API-Key': API_KEY,
    'X-Nonce': nonce,
    'X-Signature': signature,
    'Content-Type': 'application/json',
    Accept: 'application/json',
  }
}

async function fetchLive(timeoutMs = 12_000): Promise<RawCatalog> {
  const path = '/markers-and-brands'
  const ac = new AbortController()
  const timer = setTimeout(() => ac.abort(), timeoutMs)
  try {
    const res = await fetch(BASE + path, {
      method: 'POST',
      headers: signHeaders(path),
      body: JSON.stringify({ cards: ALL_CARDS_PAYLOAD }),
      signal: ac.signal,
    })
    if (!res.ok) throw new Error(`Bankos live HTTP ${res.status}`)
    const json: any = await res.json()
    const data = json?.data as BankosSnapshotDoc['data']
    if (!data?.locations || Object.keys(data.locations).length < 100) {
      throw new Error('Bankos live returned a thin payload')
    }
    return { data, baseSource: 'live', generatedAt: new Date().toISOString() }
  } finally {
    clearTimeout(timer)
  }
}

async function fetchSnapshot(): Promise<RawCatalog> {
  await connectDb()
  const doc = await BankosSnapshotModel.findOne({ key: 'latest' }).lean()
  if (!doc?.data?.locations) throw new Error('Bankos: no snapshot available for fallback')
  return {
    data: doc.data as RawData,
    baseSource: 'snapshot',
    generatedAt: doc.generatedAt ? new Date(doc.generatedAt).toISOString() : null,
  }
}

/** Con Bankos caído se vuelve a probar la API viva a los 5 minutos, no a los 30. */
const RETRY_MS = 5 * 60 * 1000
let refreshing: Promise<{ catalog: RawCatalog; source: 'live' | 'snapshot' }> | null = null

/** Deja `catalog` en la caché como si se hubiera leído hace (TTL − `validFor`). */
function remember(catalog: RawCatalog, validFor: number): void {
  cache = { catalog, ts: Date.now() - (TTL_MS - validFor) }
}

const isNewer = (candidate: RawCatalog, held: RawCatalog): boolean =>
  Date.parse(candidate.generatedAt ?? '') > Date.parse(held.generatedAt ?? '')

async function pull(): Promise<{ catalog: RawCatalog; source: 'live' | 'snapshot' }> {
  try {
    const catalog = await fetchLive()
    remember(catalog, TTL_MS)
    return { catalog, source: 'live' }
  } catch (liveErr) {
    try {
      const snapshot = await fetchSnapshot()
      // Lo que ya está en memoria se queda si el respaldo no es más nuevo: el mismo respaldo
      // conserva SU objeto (de él cuelgan la fusión y los índices, y rehacerlos cada 5 minutos no
      // cambia nada), y una lectura viva de hace media hora vale más que el respaldo de ayer.
      const held = cache?.catalog
      const catalog = held && !isNewer(snapshot, held) ? held : snapshot
      remember(catalog, RETRY_MS)
      return { catalog, source: 'snapshot' }
    } catch (snapErr) {
      // Con un catálogo en memoria, se sigue sirviendo ése y se reintenta recién en 5 minutos.
      if (cache) remember(cache.catalog, RETRY_MS)
      throw new Error(
        `Bankos unavailable: live failed (${(liveErr as Error).message}) and no snapshot (${(snapErr as Error).message})`,
        { cause: snapErr }
      )
    }
  }
}

/** Una sola lectura en curso por proceso: quien llega mientras tanto espera la misma. */
function refresh(): Promise<{ catalog: RawCatalog; source: 'live' | 'snapshot' }> {
  refreshing ??= pull().finally(() => {
    refreshing = null
  })
  return refreshing
}

/**
 * The whole-country catalog (all banks), memoised for {@link TTL_MS}. Live first; on any live
 * failure (Render cold-start, timeout, outage) it serves the backend snapshot instead.
 *
 * Nobody pulls it twice at once, and nobody waits for a renewal: with a catalog in memory an
 * expired cache is served as it is while ONE pull runs behind. Without that, every request that
 * arrived during a pull did its own (a ~1.9 MB payload each, plus its own merge and indexes).
 */
export async function getRawCatalog(): Promise<{
  catalog: RawCatalog
  source: 'live' | 'snapshot' | 'cache'
}> {
  if (!cache) return refresh()
  if (Date.now() - cache.ts >= TTL_MS && !refreshing) {
    refresh().catch(error => {
      console.warn('Bankos: no se pudo renovar el catálogo:', (error as Error)?.message)
    })
  }
  // Lo guardado puede ser el respaldo (Bankos vivo caído): entonces se dice respaldo, no «en caché».
  // Hasta el 2026-12-21 salía 'cache' y la página pintaba «Datos en vivo» con la fecha de ayer.
  return {
    catalog: cache.catalog,
    source: cache.catalog.baseSource === 'snapshot' ? 'snapshot' : 'cache',
  }
}

/** Hoy en Montevideo, AAAA-MM-DD: contra esto se decide si una oferta con fecha sigue vigente. */
export const montevideoToday = (now: Date = new Date()): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Montevideo' }).format(now)

/** Sin Bankos (vivo y respaldo caídos) el catálogo arranca vacío y lo llena la otra fuente. */
const EMPTY_BANKOS: RawData = { brands: {}, locations: {}, bankBrands: {}, brandLocations: {} }

export interface DiscountCatalog {
  /** Bankos + Tengui, con la forma de Bankos. */
  catalog: RawCatalog
  source: 'live' | 'snapshot' | 'cache'
  /**
   * Sólo Bankos. De acá sale QUÉ marcas tienen página propia y con qué slug (y el sitemap): la
   * segunda fuente suma cobertura al buscador, no URLs indexables.
   */
  bankosData: RawData
  sources: DiscountSourcesState
  stats: MergeStats
  /** Los productos de la segunda fuente (vacío si no está). */
  products: SourceProductRow[]
}

// La fusión se paga una vez por catálogo de Bankos (objeto nuevo cada 30 min), por snapshot de
// Tengui y por día: el día entra porque decide qué ofertas con fecha siguen vigentes.
const merged = new WeakMap<object, { stamp: string; data: RawData; stats: MergeStats }>()

/**
 * El catálogo de descuentos con las dos fuentes. Es lo que leen el mapa, las listas, las marcas,
 * los locales, el análisis y los avisos de descuentos (`bankos:alerts`). {@link getRawCatalog}
 * sigue devolviendo Bankos solo, para quien lo necesita así (qué marcas tienen página y el sitemap).
 *
 * Una fuente caída no tapa a la otra: sin Tengui la salida es el objeto de Bankos tal cual; sin
 * Bankos queda lo que publica Tengui, y `sources` dice cuál falta.
 */
export async function getDiscountCatalog(): Promise<DiscountCatalog> {
  const [bankos, kingui] = await Promise.all([
    getRawCatalog().then(
      ok => ({ ok, error: null }),
      (error: unknown) => ({ ok: null, error })
    ),
    getKinguiSource(),
  ])
  if (!bankos.ok && !kingui.data) throw bankos.error
  const base: RawCatalog = bankos.ok?.catalog ?? {
    data: EMPTY_BANKOS,
    baseSource: 'snapshot',
    generatedAt: kingui.generatedAt,
  }
  const sources: DiscountSourcesState = {
    bankos: bankos.ok
      ? { state: base.baseSource, generatedAt: base.generatedAt }
      : { state: 'down', generatedAt: null },
    kingui: { state: kingui.state, generatedAt: kingui.generatedAt },
  }
  const source = bankos.ok?.source ?? 'snapshot'
  if (!kingui.data) {
    return {
      catalog: base,
      source,
      bankosData: base.data,
      sources,
      stats: emptyMergeStats(),
      products: [],
    }
  }
  const today = montevideoToday()
  const stamp = `${kingui.generatedAt}|${today}`
  let hit = merged.get(base.data)
  if (!hit || hit.stamp !== stamp) {
    hit = { stamp, ...mergeDiscountSources(base.data, kingui.data, { today }) }
    merged.set(base.data, hit)
  }
  return {
    catalog: { ...base, data: hit.data },
    source,
    bankosData: base.data,
    sources,
    stats: hit.stats,
    products: sourceProducts(kingui.data.products),
  }
}

/** Flatten the raw catalog into per-store items for the given banks (deduped by store). */
/**
 * Con qué tipos de tarjeta hay ofertas por producto en un par. Una oferta sin tipo confirmado
 * cuenta para los dos: se lista en ambos, marcada como sin confirmar.
 */
function offerKindsOf(offers: readonly DiscountOffer[] | undefined): {
  offerKinds?: Array<'credit' | 'debit'>
} {
  if (!offers?.length) return {}
  const kinds = (['credit', 'debit'] as const).filter(kind =>
    offers.some(offer => offer.kind === kind || offer.kind === 'unknown')
  )
  return kinds.length ? { offerKinds: kinds } : {}
}

/**
 * El id de la fila de una marca que no tiene ningún local con coordenadas. Lleva el prefijo de la
 * fuente que la publica: no es un local de Bankos ni uno de Tengui, y no abre ninguna ficha.
 */
export function brandOnlyId(brandId: string): string {
  return brandId.startsWith('kingui-')
    ? `kingui-brand-${brandId.slice('kingui-'.length)}`
    : `brand-${brandId}`
}

export interface FlattenOptions {
  /**
   * Suma una fila por cada marca con beneficio y SIN local ubicable (`brandOnly: true`, sin
   * coordenadas reales). Sólo la pide quien sabe separarlas: nunca van al mapa ni a «cerca mío».
   */
  brandOnly?: boolean
}

export function flattenForBanks(
  data: RawData,
  bankIds: string[],
  options: FlattenOptions = {}
): BankosItem[] {
  const perBrand = new Map<string, BankosItem['banks']>()
  // Un beneficio con alcance («sólo en Maldonado») vale en SUS locales, no en toda la marca.
  const onlyAt = new Map<string, Set<string>>()
  const scopeId = (bankId: string, brandId: string) => `${bankId}\n${brandId}`
  // Which issuers discount each brand but are NOT among the chosen cards. Bankos answers
  // "Obtén descuento con:" on a miss; we answer it on every store, so the reader always sees the
  // card that would have paid off — without having to search the brand first.
  const selected = new Set(bankIds)
  const othersByBrand = new Map<string, BankosItem['otherBanks']>()
  for (const [bankId, brandMap] of Object.entries(data.bankBrands ?? {})) {
    if (selected.has(bankId)) continue
    const bank = BANKOS_BANK_BY_ID[bankId]
    if (!bank) continue
    for (const [brandId, disc] of Object.entries(brandMap ?? {})) {
      // Con alcance por sucursal no se puede decir «acá también descuenta»: no es en todas.
      if (disc?.onlyLocationIds) continue
      if (!othersByBrand.has(brandId)) othersByBrand.set(brandId, [])
      othersByBrand.get(brandId)!.push({ bankId, bankName: bank.name, color: bank.color })
    }
  }
  for (const bankId of bankIds) {
    const brandMap = data.bankBrands?.[bankId]
    if (!brandMap) continue
    const bank = BANKOS_BANK_BY_ID[bankId]
    if (!bank) continue
    for (const [brandId, disc] of Object.entries(brandMap)) {
      if (!perBrand.has(brandId)) perBrand.set(brandId, [])
      perBrand.get(brandId)!.push({
        bankId,
        bankName: bank.name,
        color: bank.color,
        creditDescription: disc.creditDescription ?? null,
        debitDescription: disc.debitDescription ?? null,
        hasCredit: !!disc.hasCredit,
        hasDebit: !!disc.hasDebit,
        // ISO weekdays the benefit applies on (1 = lunes .. 7 = domingo); null = every day.
        availableDays: Array.isArray(disc.availableDays)
          ? (disc.availableDays as number[]).filter(n => Number.isInteger(n) && n >= 1 && n <= 7)
          : null,
        ...(disc.source && disc.source !== 'bankos' ? { source: disc.source } : {}),
        ...offerKindsOf(disc.offers),
        ...(disc.kindUnconfirmed ? { kindUnconfirmed: true } : {}),
        ...(disc.daysUnconfirmed ? { daysUnconfirmed: true } : {}),
      })
      if (disc.onlyLocationIds) onlyAt.set(scopeId(bankId, brandId), new Set(disc.onlyLocationIds))
    }
  }

  const items: BankosItem[] = []
  for (const [brandId, allBanks] of perBrand) {
    const scoped = allBanks.some(bank => onlyAt.has(scopeId(bank.bankId, brandId)))
    const brand = data.brands?.[brandId]
    const brandName = brand?.name || brandId
    const categories = brand?.categories || []
    const keywords = brand?.keywords || []
    let located = 0
    for (const locId of data.brandLocations?.[brandId] || []) {
      const loc = data.locations?.[locId]
      const coords = loc?.location?.coordinates
      if (!coords || coords.length !== 2) continue
      located++
      const banks = scoped
        ? allBanks.filter(bank => onlyAt.get(scopeId(bank.bankId, brandId))?.has(locId) ?? true)
        : allBanks
      if (!banks.length) continue
      items.push({
        locationId: locId,
        brandId,
        brandName,
        categories,
        keywords,
        otherBanks: othersByBrand.get(brandId) ?? [],
        rating: loc?.rating ?? brand?.avgRating ?? 0,
        lng: coords[0],
        lat: coords[1],
        banks,
        ...(loc?.source === 'kingui' ? { source: 'kingui' as const } : {}),
      })
    }
    // Una marca sin ningún punto en el mapa (vende por internet, o la fuente no publica dónde
    // queda) es un resultado de marca: figura en la lista y en ningún lugar del mapa.
    if (options.brandOnly && !located) {
      items.push({
        locationId: brandOnlyId(brandId),
        brandId,
        brandName,
        categories,
        keywords,
        otherBanks: othersByBrand.get(brandId) ?? [],
        rating: brand?.avgRating ?? 0,
        lng: 0,
        lat: 0,
        banks: allBanks,
        brandOnly: true,
        ...(brand?.source === 'kingui' ? { source: 'kingui' as const } : {}),
      })
    }
  }
  return items
}

const compactKind = (kind: DiscountOffer['kind']): CompactOffer['kind'] =>
  kind === 'credit' || kind === 'debit' ? kind : 'unknown'

/** La oferta con lo justo para que la lista resuelva, ordene y marque; el resto se pide aparte. */
export function compactOffer(offer: DiscountOffer): CompactOffer {
  const cap = capPhrase(offer.conditions)
  return {
    id: offer.id,
    bankId: offer.bankId,
    kind: compactKind(offer.kind),
    productIds: offer.productIds ?? [],
    percentage: offer.percentage ?? null,
    extra: offer.extra ?? null,
    days: offer.days ?? null,
    daysConfirmed: offer.daysConfirmed !== false,
    endsAt: offer.endsAt ?? null,
    ...(offer.locationIds?.length ? { locationIds: offer.locationIds } : {}),
    ...(offer.branchScope && !offer.locationIds?.length ? { scopeUnresolved: true } : {}),
    ...(cap ? { cap } : {}),
    ...(offer.cardLabel ? { cardLabel: offer.cardLabel } : {}),
  }
}

/**
 * Lo que se sabe de cada marca además de sus locales: opiniones con su cantidad, nivel de precio,
 * cuándo apareció, logo y las ofertas estructuradas de los emisores elegidos. Va una vez por marca
 * y no en cada local. Una marca sin ninguno de esos datos no figura.
 */
export function brandFactsFor(
  data: RawData,
  brandIds: Iterable<string>,
  bankIds: string[]
): Record<string, BrandFacts> {
  const out: Record<string, BrandFacts> = {}
  for (const brandId of new Set(brandIds)) {
    const brand = data.brands?.[brandId]
    const facts: BrandFacts = {}
    const logo = ownLogoUrl(brand?.logoUrl)
    if (logo) facts.logoUrl = logo
    const rating = brand?.reviews?.rating
    const count = brand?.reviews?.count ?? 0
    if (typeof rating === 'number' && rating > 0 && count > 0) facts.reviews = { rating, count }
    if (typeof brand?.priceLevel === 'number') facts.priceLevel = brand.priceLevel
    if (brand?.firstSeenAt) facts.firstSeenAt = brand.firstSeenAt.slice(0, 10)
    const offers: CompactOffer[] = []
    const seen = new Set<string>()
    for (const bankId of bankIds) {
      for (const offer of data.bankBrands?.[bankId]?.[brandId]?.offers ?? []) {
        if (seen.has(offer.id)) continue
        seen.add(offer.id)
        offers.push(compactOffer(offer))
      }
    }
    if (offers.length) facts.offers = offers
    if (Object.keys(facts).length) out[brandId] = facts
  }
  return out
}

const httpUrl = (url: string | null | undefined): string | null =>
  typeof url === 'string' && /^https?:\/\//i.test(url) ? url : null

const isoWeekdays = (days: unknown): number[] | null => {
  const list = Array.isArray(days)
    ? days.filter((n): n is number => Number.isInteger(n) && n >= 1 && n <= 7)
    : []
  return list.length ? list : null
}

/**
 * Las condiciones completas de los beneficios de una marca, emisor por emisor; null si la marca no
 * está en el catálogo.
 *
 * Cada fuente va por separado y con su nombre: lo que publica Bankos es su frase; lo que publica
 * Tengui son ofertas por producto. Nunca se unen textos, días ni condiciones de una con la otra.
 */
export function brandOffersDetail(
  data: RawData,
  brandId: string
): { brandName: string; issuers: BrandOffersIssuer[] } | null {
  const brand = data.brands?.[brandId]
  if (!brand) return null
  const issuers: BrandOffersIssuer[] = []
  for (const [bankId, brandMap] of Object.entries(data.bankBrands ?? {})) {
    const pair = brandMap?.[brandId]
    const bank = BANKOS_BANK_BY_ID[bankId]
    if (!pair || !bank) continue
    const offers: BrandOfferDetail[] = (pair.offers ?? []).map(offer => ({
      id: offer.id,
      cardLabel: offer.cardLabel || '',
      kind: compactKind(offer.kind),
      percentage: offer.percentage ?? null,
      extra: offer.extra ?? null,
      text: offer.text || '',
      days: offer.days ?? null,
      daysConfirmed: offer.daysConfirmed !== false,
      startsAt: offer.startsAt ?? null,
      endsAt: offer.endsAt ?? null,
      branchScope: offer.branchScope ?? null,
      scopeResolved: !offer.branchScope || !!offer.locationIds?.length,
      termsUrl: httpUrl(offer.termsUrl),
      conditions: (offer.conditions ?? []).filter(c => typeof c === 'string' && c.trim()),
    }))
    // Un par que sólo publica Tengui trae una frase armada por nosotros para las rutas viejas: no
    // es de Bankos y no se muestra como tal.
    const fromBankos = pair.source !== 'kingui'
    issuers.push({
      bankId,
      bankName: bank.name,
      bankos:
        fromBankos && (pair.creditDescription || pair.debitDescription)
          ? {
              credit: pair.creditDescription ?? null,
              debit: pair.debitDescription ?? null,
              days: isoWeekdays(pair.availableDays),
            }
          : null,
      offers,
    })
  }
  return { brandName: brand.name || brandId, issuers }
}

/**
 * Igual que {@link flattenForBanks}, pero filtrando por la TARJETA y no por el emisor.
 *
 * EL BUG QUE ARREGLA. La pantalla deja elegir "BROU Débito", pero la consulta viajaba con el
 * emisor pelado (`banks=brou`) y el emisor descuenta con las dos. Medido contra la API viva el
 * 2026-09-02: BROU devuelve 1.224 locales y sólo 193 publican beneficio con débito. Es decir que
 * quien elegía su tarjeta de débito veía 1.031 comercios donde su tarjeta NO sirve — 84 % de
 * ruido, y en la única pantalla del sitio cuya pregunta es "¿me sirve mi tarjeta acá?".
 *
 * Un local entra sólo si alguna de las tarjetas elegidas tiene beneficio ahí, y cada emisor viaja
 * con `matchedKinds`, que es con cuál de los medios de pago del visitante aplica: sin eso la ficha
 * seguiría mostrando el texto de crédito a alguien que sólo tiene la de débito.
 */
export function flattenForCards(
  data: RawData,
  cardIds: string[],
  options: FlattenOptions = {}
): BankosItem[] {
  const wanted = new Map<string, Set<'credit' | 'debit'>>()
  for (const card of BANKOS_CARDS) {
    if (!cardIds.includes(card.id)) continue
    const set = wanted.get(card.bankId) ?? new Set<'credit' | 'debit'>()
    set.add(card.type)
    wanted.set(card.bankId, set)
  }
  if (!wanted.size) return []

  const items = flattenForBanks(data, [...wanted.keys()], options)
  const out: BankosItem[] = []
  for (const item of items) {
    const banks: BankosItem['banks'] = []
    for (const bank of item.banks) {
      const kinds = wanted.get(bank.bankId)
      if (!kinds) continue
      const matched: Array<'credit' | 'debit'> = []
      // Vale la frase de Bankos o una oferta por producto de la segunda fuente: un par que Bankos
      // publica sólo en crédito puede tener, en Tengui, una oferta de débito.
      const has = (kind: 'credit' | 'debit') =>
        (kind === 'credit'
          ? bank.hasCredit && !!bank.creditDescription
          : bank.hasDebit && !!bank.debitDescription) || !!bank.offerKinds?.includes(kind)
      if (kinds.has('credit') && has('credit')) matched.push('credit')
      if (kinds.has('debit') && has('debit')) matched.push('debit')
      if (!matched.length) continue
      // Sin días de la fuente, los que nombra el texto de lo que el visitante tiene («los viernes»):
      // vacío vale «todos los días» y un lunes los contaba como «aplica hoy» (21/12/2026).
      const textDays = bank.availableDays?.length ? null : daysForMatchedKinds(bank, matched)
      banks.push({
        ...bank,
        matchedKinds: matched,
        ...(textDays ? { availableDays: textDays, daysFromText: true } : {}),
      })
    }
    if (banks.length) out.push({ ...item, banks })
  }
  return out
}

/** Marcas alcanzables con las tarjetas elegidas, contadas sobre el resultado ya filtrado. */
export function brandCountForCards(data: RawData, cardIds: string[]): number {
  return new Set(flattenForCards(data, cardIds).map(i => i.brandId)).size
}

export function brandCountForBanks(data: RawData, bankIds: string[]): number {
  const set = new Set<string>()
  for (const bankId of bankIds) {
    const bm = data.bankBrands?.[bankId]
    if (bm) for (const b of Object.keys(bm)) set.add(b)
  }
  return set.size
}
