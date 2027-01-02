import { CarAdvisorSnapshotModel } from '../models/CarAdvisorSnapshot'
import { CarCareModel } from '../models/CarCare'
import { CarCatalogMetaModel } from '../models/CarCatalogMeta'
import { CarMarketSnapshotModel } from '../models/CarMarketSnapshot'
import { CarModelInfoModel } from '../models/CarModelInfo'
import { CarOpportunitySnapshotModel } from '../models/CarOpportunitySnapshot'
import { CarReportSnapshotModel } from '../models/CarReportSnapshot'
import { CarResaleSnapshotModel } from '../models/CarResaleSnapshot'
import { CarRiskSnapshotModel } from '../models/CarRiskSnapshot'
import {
  CAR_BODY_TYPES,
  CAR_COLORS,
  CAR_SOURCE_RULES,
  CAR_SOURCES_PUBLIC,
  CAR_TRANSMISSIONS,
  carSafePermalink,
  carSafePicture,
} from '../../utils/cars'
import { carElectricRow } from '../../utils/carElectric'
import { carNewPriceRow, carUsedPriceRow } from '../../utils/carNewPrice'
import { carSaleSpeedRow } from '../../utils/carSaleSpeed'
import { carPartsRow } from '../../utils/carParts'
import { CAR_SIZES } from '../../utils/carSize'
import { CAR_DRIVETRAINS, CAR_EQUIPMENT, CAR_STEERINGS } from '../../utils/carsSpecs'
import type {
  PublicCarAdvisorSnapshot,
  PublicCarBody,
  PublicCarCatalogMeta,
  PublicCarDimensions,
  PublicCarSafety,
  PublicCarSafetyTest,
  PublicCarEquipment,
  PublicCarFuelEconomy,
  PublicCarListing,
  PublicCarMarketSnapshot,
  PublicCarModelFact,
  PublicCarModelFacts,
  PublicCarNewCatalogMeta,
  PublicCarOpportunitySnapshot,
  PublicCarReference,
  PublicCarReportSnapshot,
  PublicCarResaleSnapshot,
  PublicCarRisk,
  PublicCarRiskSnapshot,
  PublicCarSize,
  PublicCarSource,
  PublicCarSpecs,
} from '../../utils/carsPublic'
import { validCarAdvisorSnapshot } from '../../utils/carAdvisor'
import { validCarResaleSnapshot } from '../../utils/carResale'
import { carOwnershipRow } from '../../utils/carOwnership'
import { carDealerOfferRow, carPhotoInspectionRow } from '../../utils/carDealerOffer'
import { carReviewRow } from '../../utils/carReviews'
import { validCarCare, type PublicCarCare } from '../../utils/carCare'
import { validCarModelInfo, type PublicCarModelInfo } from '../../utils/carModelInfo'
import { advertFactsRow } from '../../utils/advertFacts'
import { connectDb } from './db'

const CAR_FIELDS = [
  'key',
  'source',
  'sourceName',
  'brand',
  'brandSlug',
  'model',
  'modelSlug',
  'marketSlug',
  'title',
  'year',
  'km',
  'price',
  'listedPrice',
  'currency',
  'priceUsd',
  'priceConverted',
  'currencyInferred',
  'transmission',
  'fuel',
  'fuelEconomy',
  'ev',
  'ownership',
  'body',
  'size',
  'saleSpeed',
  'parts',
  'review',
  'advert',
  'doors',
  'color',
  'engine',
  'trim',
  'department',
  'neighborhood',
  'sellerType',
  'dealerName',
  'picture',
  'pictureCount',
  'permalink',
  'firstSeen',
  'lastSeen',
  'priceDrop',
  'flags',
  'risks',
  'opportunity',
  'reference',
  'condition',
  'official',
  'priceFrom',
  'yearInferred',
  'newPrice',
  'usedPrice',
  // Las estrellas de Latin NCAP: pocas y chicas, y la tarjeta muestra la línea de seguridad.
  'safety',
  // Only the flag: the phone itself lives in `carcontacts` and is served by /api/cars/contact/[key].
  'hasContact',
] as const

export const carListingProjection: Record<string, 0 | 1> = Object.fromEntries([
  ['_id', 0],
  ...CAR_FIELDS.map(field => [field, 1]),
])
// The advert's page alone carries its gallery and spec sheet: a list of 24 cards has no use for
// six photo URLs and forty equipment keys per row.
export const carFichaProjection: Record<string, 0 | 1> = {
  ...carListingProjection,
  pictures: 1,
  specs: 1,
  dimensions: 1,
  modelFacts: 1,
  // «¿Cuánto pagaría una automotora?» con su cuenta y los daños de las fotos: sólo la ficha los muestra.
  dealerOffer: 1,
  photoInspection: 1,
}

const sourceOf = (value: unknown): PublicCarSource =>
  CAR_SOURCES_PUBLIC.includes(value as PublicCarSource)
    ? (value as PublicCarSource)
    : 'mercadolibre'

function referenceOf(value: any): PublicCarReference | null {
  if (!value || !(Number(value.priceUsd) > 0)) return null
  return {
    priceUsd: Number(value.priceUsd),
    basis: value.basis === 'version' ? 'version' : 'year',
    updatedAt: String(value.updatedAt ?? ''),
  }
}
const optionalText = (value: unknown): string | null => (typeof value === 'string' ? value : null)
const optionalNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const FUEL_ECONOMY_BASES = ['advert', 'model_engine', 'model', 'engine_class'] as const

/** Litres per 100 km, rebuilt field by field; anything malformed is no figure rather than a wrong one. */
function fuelEconomyOf(value: unknown): PublicCarFuelEconomy | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const litersPer100Km = optionalNumber(row.litersPer100Km)
  const basis = FUEL_ECONOMY_BASES.find(item => item === row.basis)
  if (litersPer100Km === null || litersPer100Km <= 0 || !basis) return null
  return {
    litersPer100Km,
    city: optionalNumber(row.city),
    highway: optionalNumber(row.highway),
    combined: optionalNumber(row.combined),
    basis,
    sellers: optionalNumber(row.sellers),
  }
}

/** La carrocería, rearmada de cero: un valor que no está en la lista no se publica. */
function bodyOf(value: unknown): PublicCarBody | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const type = CAR_BODY_TYPES.find(item => item === row.type)
  if (!type) return null
  return { type, basis: row.basis === 'model' ? 'model' : 'advert' }
}

/** Una nota de 0 a 5, o null: nada fuera de eso se publica como estrellas. */
const starsOf = (value: unknown): number | null => {
  const number = optionalNumber(value)
  return number !== null && Number.isInteger(number) && number >= 0 && number <= 5 ? number : null
}

const NCAP_RESULT_PREFIX = 'https://www.latinncap.com/es/resultado/'

/** Un ensayo de Latin NCAP, rearmado: enlace sólo a latinncap.com y alguna nota legible. */
function safetyTestOf(value: unknown): PublicCarSafetyTest | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const year = optionalNumber(row.year)
  const url = typeof row.url === 'string' && row.url.startsWith(NCAP_RESULT_PREFIX) ? row.url : null
  const title = optionalText(row.title)
  const stars = starsOf(row.stars)
  const adult = starsOf(row.adult)
  const child = starsOf(row.child)
  if (!year || !url || !title || (stars === null && (adult === null || child === null))) return null
  return {
    stars,
    adult: stars === null ? adult : null,
    child: stars === null ? child : null,
    year,
    protocol: optionalNumber(row.protocol),
    title,
    url,
    note: optionalText(row.note),
  }
}
function safetyOf(value: unknown): PublicCarSafety | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const list = (items: unknown) =>
    (Array.isArray(items) ? items : [])
      .map(safetyTestOf)
      .filter((item): item is PublicCarSafetyTest => !!item)
  const current = list(row.current)
  if (!current.length) return null
  return { current, older: list(row.older), readAt: String(row.readAt ?? '') }
}

function sizeOf(value: unknown): PublicCarSize | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const type = CAR_SIZES.find(item => item === row.type)
  return type ? { type, basis: row.basis === 'advert' ? 'advert' : 'model' } : null
}

const FACT_BASES = ['version', 'model_year', 'model'] as const

/** Un dato deducido del modelo: con su base y sus vendedores, o nada. */
function factOf<T>(value: unknown, read: (raw: unknown) => T | null): PublicCarModelFact<T> | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const fact = read(row.value)
  const basis = FACT_BASES.find(item => item === row.basis)
  const sellers = optionalNumber(row.sellers)
  return fact !== null && basis && sellers ? { value: fact, basis, sellers } : null
}

function modelFactsOf(value: unknown): PublicCarModelFacts | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const count = (raw: unknown): number | null =>
    Number.isInteger(raw) && Number(raw) > 0 && Number(raw) < 20 ? Number(raw) : null
  const facts: PublicCarModelFacts = {
    doors: factOf(row.doors, count),
    transmission: factOf(
      row.transmission,
      raw => CAR_TRANSMISSIONS.find(item => item === raw) ?? null
    ),
    engine: factOf(row.engine, raw => (typeof raw === 'string' && raw.length <= 8 ? raw : null)),
    seats: factOf(row.seats, count),
    drivetrain: factOf(row.drivetrain, raw => CAR_DRIVETRAINS.find(item => item === raw) ?? null),
  }
  return Object.values(facts).some(Boolean) ? facts : null
}

const DIMENSION_BASES = ['advert', 'model_year', 'model', 'reference'] as const

/** Las medidas, rearmadas campo por campo y dentro del rango de un auto: sin largo o alto, nada. */
function dimensionsOf(value: unknown): PublicCarDimensions | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const within = (field: unknown, min: number, max: number): number | null => {
    const number = optionalNumber(field)
    return number !== null && number >= min && number <= max ? Math.round(number) : null
  }
  const lengthMm = within(row.lengthMm, 2000, 7000)
  const heightMm = within(row.heightMm, 1000, 2600)
  const basis = DIMENSION_BASES.find(item => item === row.basis)
  if (lengthMm === null || heightMm === null || !basis) return null
  return {
    lengthMm,
    heightMm,
    widthMm: within(row.widthMm, 1000, 2600),
    wheelbaseMm: within(row.wheelbaseMm, 1500, 4500),
    basis,
    sellers: optionalNumber(row.sellers),
    article: basis === 'reference' ? optionalText(row.article) : null,
    statedLengthMm: basis === 'reference' ? within(row.statedLengthMm, 2000, 7000) : null,
  }
}

const positiveNumber = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : null
const optionalBoolean = (value: unknown): boolean | null =>
  value === true ? true : value === false ? false : null

/** La ficha técnica, rearmada campo por campo: una clave o un valor fuera de lista no se publica. */
function specsOf(value: unknown): PublicCarSpecs | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  if (typeof row.readAt !== 'string' || !row.readAt) return null
  const keys = (list: unknown): PublicCarEquipment[] =>
    Array.isArray(list) ? CAR_EQUIPMENT.filter(key => list.includes(key)) : []
  return {
    readAt: row.readAt,
    powerHp: positiveNumber(row.powerHp),
    valvesPerCylinder: positiveNumber(row.valvesPerCylinder),
    gears: positiveNumber(row.gears),
    drivetrain: CAR_DRIVETRAINS.find(item => item === row.drivetrain) ?? null,
    steering: CAR_STEERINGS.find(item => item === row.steering) ?? null,
    fuelTankL: positiveNumber(row.fuelTankL),
    trunkL: positiveNumber(row.trunkL),
    lengthMm: positiveNumber(row.lengthMm),
    heightMm: positiveNumber(row.heightMm),
    widthMm: positiveNumber(row.widthMm),
    wheelbaseMm: positiveNumber(row.wheelbaseMm),
    seats: positiveNumber(row.seats),
    equipment: keys(row.equipment),
    missing: keys(row.missing),
    singleOwner: optionalBoolean(row.singleOwner),
    acceptsTrade: optionalBoolean(row.acceptsTrade),
    negotiable: optionalBoolean(row.negotiable),
    mechanicalWarranty: optionalBoolean(row.mechanicalWarranty),
    factoryWarranty: optionalBoolean(row.factoryWarranty),
  }
}

const GALLERY_MAX = 6
/** La galería del aviso, cada foto atada al host de su fuente como la de portada. */
function picturesOf(source: PublicCarSource, value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const pictures: string[] = []
  for (const url of value) {
    const safe = carSafePicture(source, url)
    if (safe && !pictures.includes(safe)) pictures.push(safe)
    if (pictures.length >= GALLERY_MAX) break
  }
  return pictures
}

const RISK_CATEGORIES = [
  'deuda',
  'papeles',
  'siniestro',
  'recupero',
  'mecanica',
  'reparaciones',
  'chapa_extranjera',
  'uso_intensivo',
] as const

// La cita es texto del vendedor y se vuelve a acotar al leer: la frontera pública se revalida de
// este lado, no se confía en lo que quedó escrito en la base.
const riskOf = (raw: Record<string, unknown>): PublicCarRisk | null => {
  const category = RISK_CATEGORIES.find(name => name === raw.category)
  const quote = typeof raw.quote === 'string' ? raw.quote.slice(0, 200).trim() : ''
  if (!category || !quote) return null
  return {
    category,
    severity: raw.severity === 'media' ? 'media' : 'alta',
    quote,
    from: raw.from === 'title' ? 'title' : 'description',
  }
}

/** Rebuilds a public row field by field: unknown fields in the collection never reach the wire. */
export function publicCarRow(row: Record<string, any>): PublicCarListing {
  const source = sourceOf(row.source)
  return {
    key: String(row.key),
    source,
    sourceName: CAR_SOURCE_RULES[source].name,
    brand: String(row.brand),
    brandSlug: String(row.brandSlug),
    model: String(row.model),
    modelSlug: String(row.modelSlug),
    marketSlug: String(row.marketSlug),
    title: String(row.title),
    year: Number(row.year),
    km: optionalNumber(row.km),
    price: Number(row.price),
    // What the portal lists when the price is the cash price the advert states (often the down
    // payment). A missing or non-positive value means the listed number IS the price.
    listedPrice:
      optionalNumber(row.listedPrice) !== null && Number(row.listedPrice) > 0
        ? Number(row.listedPrice)
        : null,
    currency: row.currency === 'UYU' ? 'UYU' : 'USD',
    priceUsd: Number(row.priceUsd),
    priceConverted: row.priceConverted === true,
    currencyInferred: row.currencyInferred === true,
    transmission: row.transmission ?? null,
    fuel: row.fuel ?? null,
    fuelEconomy: fuelEconomyOf(row.fuelEconomy),
    ev: row.fuel === 'electrico' ? carElectricRow(row.ev) : null,
    ownership: carOwnershipRow(row.ownership),
    body: bodyOf(row.body),
    doors:
      Number.isInteger(row.doors) && Number(row.doors) > 0 && Number(row.doors) < 10
        ? Number(row.doors)
        : null,
    color: CAR_COLORS.find(item => item === row.color) ?? null,
    engine: optionalText(row.engine),
    trim: optionalText(row.trim),
    department: optionalText(row.department),
    neighborhood: optionalText(row.neighborhood),
    sellerType: row.sellerType ?? null,
    dealerName: optionalText(row.dealerName),
    picture: carSafePicture(source, row.picture),
    pictureCount: optionalNumber(row.pictureCount),
    pictures: picturesOf(source, row.pictures),
    permalink: carSafePermalink(source, row.permalink),
    firstSeen: String(row.firstSeen),
    lastSeen: String(row.lastSeen),
    priceDrop: row.priceDrop
      ? {
          from: Number(row.priceDrop.from),
          currency: row.priceDrop.currency === 'UYU' ? 'UYU' : 'USD',
          since: String(row.priceDrop.since),
        }
      : null,
    flags: Array.isArray(row.flags)
      ? row.flags.filter((flag: unknown) => typeof flag === 'string')
      : [],
    // La cita del vendedor se revalida acá también: sin cita legible no se publica el riesgo.
    risks: (Array.isArray(row.risks) ? row.risks : [])
      .map((item: Record<string, unknown>) => riskOf(item))
      .filter((item: PublicCarRisk | null): item is PublicCarRisk => !!item),
    opportunity: row.opportunity
      ? {
          tier: row.opportunity.tier === 'strict' ? 'strict' : 'exploratory',
          gap: Number(row.opportunity.gap),
          median: Number(row.opportunity.median),
          n: Number(row.opportunity.n),
        }
      : null,
    reference: referenceOf(row.reference),
    ...(row.condition === 'new'
      ? {
          condition: 'new' as const,
          official: row.official === true,
          priceFrom: row.priceFrom === true,
          yearInferred: row.yearInferred === true,
          // Sin el campo, la fila es anterior a la comparación: todavía no se sabe si hay usados.
          ...(row.usedPrice === undefined
            ? {}
            : { usedPrice: carUsedPriceRow(row.usedPrice, row.year) }),
        }
      : {}),
    newPrice: carNewPriceRow(row.newPrice, row.year),
    specs: specsOf(row.specs),
    dimensions: dimensionsOf(row.dimensions),
    size: sizeOf(row.size),
    saleSpeed: carSaleSpeedRow(row.saleSpeed),
    parts: carPartsRow(row.parts),
    review: carReviewRow(row.review),
    advert: advertFactsRow(row.advert),
    modelFacts: modelFactsOf(row.modelFacts),
    safety: safetyOf(row.safety),
    hasContact: row.hasContact === true,
    dealerOffer: carDealerOfferRow(row.dealerOffer),
    photoInspection: carPhotoInspectionRow(row.photoInspection, url => carSafePicture(source, url)),
  }
}

let metaCache: { expires: number; meta: PublicCarCatalogMeta } | null = null
export async function loadCarCatalogMeta(): Promise<PublicCarCatalogMeta | null> {
  if (metaCache && metaCache.expires > Date.now()) return metaCache.meta
  await connectDb()
  const doc = await CarCatalogMetaModel.findOne({ key: 'uy-cars' })
    .select({ _id: 0, meta: 1 })
    .maxTimeMS(5_000)
    .lean()
  const meta = doc?.meta
  if (!meta || meta.key !== 'uy-cars') return null
  metaCache = { meta, expires: Date.now() + 60_000 }
  return meta
}

let newMetaCache: { expires: number; meta: PublicCarNewCatalogMeta | null } | null = null
/** Los 0 km publicados (classes/autos/newStore.ts); null hasta la primera corrida de su lectura. */
export async function loadCarNewCatalogMeta(): Promise<PublicCarNewCatalogMeta | null> {
  if (newMetaCache && newMetaCache.expires > Date.now()) return newMetaCache.meta
  await connectDb()
  const doc = await CarCatalogMetaModel.findOne({ key: 'uy-cars-new' })
    .select({ _id: 0, meta: 1 })
    .maxTimeMS(5_000)
    .lean()
  const found = doc?.meta
  // Un catálogo que nadie renovó en `freshDays` no tiene ningún aviso vigente: es como no tenerlo.
  const meta =
    found?.key === 'uy-cars-new' &&
    Date.now() - Date.parse(found.generatedAt) < found.freshDays * 86_400_000
      ? found
      : null
  newMetaCache = { meta, expires: Date.now() + 60_000 }
  return meta
}

let opportunityCache: { expires: number; snapshot: PublicCarOpportunitySnapshot } | null = null
export async function loadCarOpportunities(): Promise<PublicCarOpportunitySnapshot | null> {
  if (opportunityCache && opportunityCache.expires > Date.now()) return opportunityCache.snapshot
  await connectDb()
  const doc = await CarOpportunitySnapshotModel.findOne({ key: 'used' })
    .select({ _id: 0, snapshot: 1 })
    .maxTimeMS(10_000)
    .lean()
  const raw = doc?.snapshot
  if (!raw || raw.version !== 1 || !Array.isArray(raw.items)) return null
  const snapshot: PublicCarOpportunitySnapshot = {
    ...raw,
    items: raw.items.map(entry => ({
      ...entry,
      subject: publicCarRow(entry.subject),
      comparables: entry.comparables.map(peer => ({
        key: String(peer.key),
        source: sourceOf(peer.source),
        sourceName: CAR_SOURCE_RULES[sourceOf(peer.source)].name,
        title: String(peer.title),
        year: Number(peer.year),
        km: Number(peer.km),
        priceUsd: Number(peer.priceUsd),
        trim: optionalText(peer.trim),
        engine: optionalText(peer.engine),
        sellerType: peer.sellerType ?? null,
        permalink: carSafePermalink(sourceOf(peer.source), peer.permalink),
        lastSeen: String(peer.lastSeen),
      })),
    })),
  }
  opportunityCache = { snapshot, expires: Date.now() + 180_000 }
  return snapshot
}

let riskCache: { expires: number; snapshot: PublicCarRiskSnapshot } | null = null
export async function loadCarRisks(): Promise<PublicCarRiskSnapshot | null> {
  if (riskCache && riskCache.expires > Date.now()) return riskCache.snapshot
  await connectDb()
  const doc = await CarRiskSnapshotModel.findOne({ key: 'used' })
    .select({ _id: 0, snapshot: 1 })
    .maxTimeMS(10_000)
    .lean()
  const raw = doc?.snapshot
  if (!raw || raw.version !== 1 || !Array.isArray(raw.items)) return null
  const snapshot: PublicCarRiskSnapshot = {
    ...raw,
    items: raw.items
      .map(entry => ({
        ...entry,
        subject: publicCarRow(entry.subject),
        risks: (Array.isArray(entry.risks) ? entry.risks : [])
          .map(item => riskOf(item as Record<string, unknown>))
          .filter((item): item is PublicCarRisk => !!item),
      }))
      // Un aviso sin ninguna cita legible no se publica: sin evidencia no hay afirmación.
      .filter(entry => entry.risks.length > 0),
  }
  riskCache = { snapshot, expires: Date.now() + 180_000 }
  return snapshot
}

let reportCache: { expires: number; snapshot: PublicCarReportSnapshot } | null = null
export async function loadCarReport(): Promise<PublicCarReportSnapshot | null> {
  if (reportCache && reportCache.expires > Date.now()) return reportCache.snapshot
  await connectDb()
  const doc = await CarReportSnapshotModel.findOne({ key: 'used' })
    .select({ _id: 0, snapshot: 1 })
    .maxTimeMS(10_000)
    .lean()
  const raw = doc?.snapshot
  // Son agregados: no hay fila de aviso que revalidar, sólo que el documento sea el que esperamos.
  if (!raw || raw.version !== 1 || !raw.data?.market) return null
  reportCache = { snapshot: raw, expires: Date.now() + 600_000 }
  return raw
}

let resaleCache: { expires: number; snapshot: PublicCarResaleSnapshot } | null = null
/** Qué auto conviene para revender: agregados que el job reescribe cada hora. */
export async function loadCarResale(): Promise<PublicCarResaleSnapshot | null> {
  if (resaleCache && resaleCache.expires > Date.now()) return resaleCache.snapshot
  await connectDb()
  const doc = await CarResaleSnapshotModel.findOne({ key: 'used' })
    .select({ _id: 0, snapshot: 1 })
    .maxTimeMS(10_000)
    .lean()
  const raw: unknown = doc?.snapshot
  if (!validCarResaleSnapshot(raw)) return null
  resaleCache = { snapshot: raw, expires: Date.now() + 600_000 }
  return raw
}

const marketCache = new Map<string, { expires: number; snapshot: PublicCarMarketSnapshot | null }>()
export async function loadCarMarket(slug: string): Promise<PublicCarMarketSnapshot | null> {
  const cached = marketCache.get(slug)
  if (cached && cached.expires > Date.now()) return cached.snapshot
  await connectDb()
  const doc = await CarMarketSnapshotModel.findOne({ key: slug })
    .select({ _id: 0, snapshot: 1 })
    .maxTimeMS(5_000)
    .lean()
  const raw = doc?.snapshot?.version === 1 ? doc.snapshot : null
  // Snapshots written before the ML guide existed have no guide fields.
  const snapshot = raw
    ? {
        ...raw,
        guide: Array.isArray(raw.guide) ? raw.guide : [],
        guideUpdatedAt: raw.guideUpdatedAt ?? null,
        // Los años flacos existen desde el 2026-11-30: un snapshot anterior no los trae.
        thinYears: Array.isArray(raw.thinYears) ? raw.thinYears : [],
        patentes: Array.isArray(raw.patentes) ? raw.patentes : [],
      }
    : null
  if (marketCache.size > 500) marketCache.clear()
  marketCache.set(slug, { snapshot, expires: Date.now() + 300_000 })
  return snapshot
}

/**
 * Las bandas de TODOS los modelos, sin la guía de Mercado Libre (no se licencia y es lo más pesado
 * del documento). Para la API de datos abiertos: ~370 documentos, una consulta por vencimiento
 * aunque lleguen varios pedidos juntos, y el último bueno si la base falla.
 */
export interface CarMarketBands {
  slug: string
  brand: string
  model: string
  generatedAt: string
  listings: number
  years: unknown[]
  rows: unknown[]
}
let marketBandsCache: { expires: number; items: CarMarketBands[] } | null = null
let marketBandsLoading: Promise<CarMarketBands[]> | null = null
export async function loadCarMarketBands(): Promise<CarMarketBands[]> {
  if (marketBandsCache && marketBandsCache.expires > Date.now()) return marketBandsCache.items
  marketBandsLoading ??= (async () => {
    try {
      await connectDb()
      const docs = await CarMarketSnapshotModel.find({})
        .select({
          _id: 0,
          'snapshot.version': 1,
          'snapshot.slug': 1,
          'snapshot.brand': 1,
          'snapshot.model': 1,
          'snapshot.generatedAt': 1,
          'snapshot.listings': 1,
          'snapshot.years': 1,
          'snapshot.rows': 1,
        })
        .maxTimeMS(10_000)
        .lean()
      const items = docs
        .map(doc => doc.snapshot as unknown as Partial<CarMarketBands> & { version?: number })
        .filter(snapshot => snapshot?.version === 1 && typeof snapshot.slug === 'string')
        .map(snapshot => ({
          slug: String(snapshot.slug),
          brand: String(snapshot.brand ?? ''),
          model: String(snapshot.model ?? ''),
          generatedAt: String(snapshot.generatedAt ?? ''),
          listings: Number(snapshot.listings) || 0,
          years: Array.isArray(snapshot.years) ? snapshot.years : [],
          rows: Array.isArray(snapshot.rows) ? snapshot.rows : [],
        }))
        .sort((a, b) => b.listings - a.listings || a.slug.localeCompare(b.slug))
      if (!items.length && marketBandsCache) return marketBandsCache.items
      marketBandsCache = { items, expires: Date.now() + 600_000 }
      return items
    } catch (error) {
      if (marketBandsCache) return marketBandsCache.items
      throw error
    } finally {
      marketBandsLoading = null
    }
  })()
  return marketBandsLoading
}

let advisorCache: { expires: number; snapshot: PublicCarAdvisorSnapshot } | null = null
let advisorLoading: Promise<PublicCarAdvisorSnapshot | null> | null = null
/**
 * La tabla por modelo del asesor de compra. Si la base falla o el documento no tiene la forma
 * esperada, se sigue sirviendo el último bueno: la página vive de agregados que cambian una vez por
 * hora. Un solo pedido a la base por vencimiento, aunque lleguen varios juntos.
 */
export async function loadCarAdvisor(): Promise<PublicCarAdvisorSnapshot | null> {
  if (advisorCache && advisorCache.expires > Date.now()) return advisorCache.snapshot
  advisorLoading ??= (async () => {
    try {
      await connectDb()
      const doc = await CarAdvisorSnapshotModel.findOne({ key: 'used' })
        .select({ _id: 0, snapshot: 1 })
        .maxTimeMS(10_000)
        .lean()
      const raw: unknown = doc?.snapshot
      if (!validCarAdvisorSnapshot(raw)) return advisorCache?.snapshot ?? null
      advisorCache = { snapshot: raw, expires: Date.now() + 600_000 }
      return raw
    } catch (error) {
      if (advisorCache) return advisorCache.snapshot
      throw error
    } finally {
      advisorLoading = null
    }
  })()
  return advisorLoading
}

const modelInfoCache = new Map<string, { expires: number; info: PublicCarModelInfo | null }>()
/**
 * Wikipedia y videos del modelo (`carmodelinfos`, currency-autos-models). Cambia una vez por mes:
 * media hora de caché por proceso, y una lectura que falla no esconde nada, devuelve null.
 */
export async function loadCarModelInfo(slug: string): Promise<PublicCarModelInfo | null> {
  const cached = modelInfoCache.get(slug)
  if (cached && cached.expires > Date.now()) return cached.info
  await connectDb()
  const doc = await CarModelInfoModel.findOne({ marketSlug: slug })
    .select({ _id: 0, __v: 0 })
    .maxTimeMS(3_000)
    .lean()
  const info = validCarModelInfo(doc)
  if (modelInfoCache.size > 600) modelInfoCache.clear()
  modelInfoCache.set(slug, { info, expires: Date.now() + 1_800_000 })
  return info
}

const careCache = new Map<string, { expires: number; care: PublicCarCare | null }>()
/** Campañas de retiro y service del modelo (`carcares`, currency-autos-care). Cambia una vez por día. */
export async function loadCarCare(slug: string): Promise<PublicCarCare | null> {
  const cached = careCache.get(slug)
  if (cached && cached.expires > Date.now()) return cached.care
  await connectDb()
  const doc = await CarCareModel.findOne({ marketSlug: slug })
    .select({ _id: 0 })
    .maxTimeMS(3_000)
    .lean()
  const care = validCarCare(doc)
  if (careCache.size > 600) careCache.clear()
  careCache.set(slug, { care, expires: Date.now() + 1_800_000 })
  return care
}
