/**
 * The saved searches of the directories of things for sale: computers, PC components, home equipment,
 * electric scooters and bikes, lawn mowers, solar equipment and containers. Same contract as cars and
 * motos (`listingAlertSources.ts`): the directory's own filter decides what an alert sends.
 */
import type { Model } from 'mongoose'
import type { ListingAlertKind } from '../../utils/listingAlerts'
import type { RentalAlertCandidate } from '../../utils/rentalAlerts'
import {
  COMPUTER_BELOW_VERDICTS,
  COMPUTER_CONDITION_LABEL,
  COMPUTER_META_ID,
  COMPUTER_ROW_PROJECTION,
  computerAvisoPath,
  computerCoverageOf,
  computerMatch,
  computerNormalizeQuery,
  computerOpportunityLine,
  computerSpecChips,
  COMPUTER_FRESH_DAYS_FALLBACK,
} from '../../utils/computadoras'
import type { ComputerPublicListing } from '../../utils/computadorasPublic'
import {
  CONTENEDOR_FRESH_DAYS_FALLBACK,
  CONTENEDOR_META_ID,
  CONTENEDOR_PROJECTION,
  contenedorFresh,
  contenedorKindLine,
  contenedorMatches,
  contenedorNormalize,
  contenedorPlace,
  contenedorScopeOf,
  contenedorSeller,
  contenedorSpecs,
  type ContenedorListing,
} from '../../utils/contenedores'
import {
  CORTACESPED_FRESH_DAYS_FALLBACK,
  CORTACESPED_KIND_LABEL,
  CORTACESPED_META_ID,
  CORTACESPED_ROW_PROJECTION,
  cortacespedMatch,
  cortacespedNormalizeQuery,
  cortacespedSourceLine,
  cortacespedSpecChips,
  type CortacespedPublicListing,
} from '../../utils/cortacesped'
import { EQUIPAR_FICHA_FILTROS, equiparFichaPath } from '../../utils/equiparFicha'
import {
  EQUIPAR_CONDICION_LABELS,
  EQUIPAR_SOURCE_LABELS,
  equiparProductosNormalize,
  type EquiparListingDoc,
  type RetailProductosVertical,
} from '../../utils/equiparProductos'
import {
  MONOPATIN_RASGO_CAMPOS,
  monopatinSpecChips,
  monopatinSpecsPublic,
} from '../../utils/monopatinFicha'
import {
  PC_BUILDS_ID,
  PC_ROLE_LABEL,
  pcFactLine,
  pcPublicOffer,
  type PcStoredOffer,
} from '../../utils/pcBuilder'
import {
  PC_GOOD_PRICE_PCT,
  PC_OFFER_CONDITIONS,
  PC_OFFERS_FRESH_DAYS,
  pcOfferDeal,
  pcOfferMatches,
  pcOfferSeller,
  pcOffersQuery,
  pcOfferTarget,
  pcWithFacts,
} from '../../utils/pcOffers'
import {
  SOLAR_EQ_FRESH_DAYS_FALLBACK,
  SOLAR_EQ_KIND_LABEL,
  SOLAR_EQ_META_ID,
  SOLAR_EQ_PROJECTION,
  solarEquipmentFresh,
  solarEquipmentMatches,
  solarEquipmentNormalize,
  solarEquipmentSeller,
  solarEquipmentSpecs,
  type SolarEquipment,
} from '../../utils/solarEquipment'
import {
  isTecnologiaCategory,
  TECNOLOGIA_FRESH_DAYS_FALLBACK,
  TECNOLOGIA_META_ID,
  TECNOLOGIA_ROW_PROJECTION,
  tecnologiaConditionLabel,
  tecnologiaMatch,
  tecnologiaNormalizeQuery,
  tecnologiaSourceLine,
  tecnologiaSpecChips,
  type TecnologiaPublicListing,
} from '../../utils/tecnologia'
import { ComputerCatalogModel } from '../models/ComputerCatalog'
import { ComputerMetaModel } from '../models/ComputerMeta'
import { ComputerPartOfferModel } from '../models/ComputerPartOffer'
import { ContenedorListingModel } from '../models/ContenedorListing'
import { ContenedorMetaModel } from '../models/ContenedorMeta'
import { CortacespedListingModel } from '../models/CortacespedListing'
import { CortacespedMetaModel } from '../models/CortacespedMeta'
import { EquiparListingModel } from '../models/EquiparListing'
import { MovilidadListingModel } from '../models/MovilidadListing'
import { SolarListingModel } from '../models/SolarListing'
import { SolarMetaModel } from '../models/SolarMeta'
import { TecnologiaListingModel } from '../models/TecnologiaListing'
import { TecnologiaMetaModel } from '../models/TecnologiaMeta'
import {
  EQUIPAR_PRODUCTOS_PROJECTION,
  equiparProductosCutoff,
  equiparProductosMatch,
} from './equiparProductos'
import {
  PAGE,
  candidate,
  money,
  scanFields,
  statedPrice,
  text,
  type ListingAlertMark,
  type ListingAlertSource,
  type Row,
} from './listingAlertKit'
import { computerMatchOf } from './pcGames'
import { equiparProductosMeta, movilidadProductosMeta } from './retailMeta'

/** Every id of these directories: `ml:MLU123`, `fb-123`, `store:kroser:42`. Never the `~` of an event. */
const GOODS_ID = /^[\w:.-]{1,120}$/
const HTTPS = /^https:\/\/[a-z0-9.-]+\.[a-z]{2,}\/[^\s"'<>]{0,480}$/i
const day = (now: number) => new Date(now).toISOString().slice(0, 10)
/** Never published: a price that is not one, or a Facebook advert sold, reserved or paused. */
const PUBLISHED = { suspect: false, unavailable: null }

type AnyModel = Model<any>
interface Goods {
  prefix: string
  model: AnyModel
  /** The field that identifies the advert. */
  key: string
  meta: ListingAlertSource['meta']
  /** What the directory can show, before any filter. */
  published?: (now: number) => Record<string, unknown>
  projection: Record<string, 0 | 1>
  /** The page's filter for Mongo… */
  where: (
    filters: Record<string, string>,
    now: number,
    freshDays: number
  ) => Record<string, unknown> | Promise<Record<string, unknown>>
  /** …and in memory, for the directories that filter there. */
  keep?: (row: Row, filters: Record<string, string>) => boolean
  freshDays: number
  marks?: readonly ListingAlertMark[]
  criteria?: ListingAlertSource['criteria']
  settleMs?: number
  facts: (row: Row) => Array<string | false | null | undefined>
  /** The advert's page on this site; without one the notice opens the original. */
  page?: (row: Row) => string | null
}

function goods(directory: Goods): ListingAlertSource {
  const { prefix, model, key, marks, published = () => ({}) } = directory
  return {
    prefix,
    meta: directory.meta,
    marks,
    criteria: directory.criteria,
    settleMs: directory.settleMs,
    validKey: value => GOODS_ID.test(value),
    price: statedPrice,
    scan: async (after, now) => {
      const rows = (await model
        .find({ ...published(now), ...(after ? { [key]: { $gt: after } } : {}) })
        .select(scanFields(key, marks))
        .sort({ [key]: 1 })
        .limit(PAGE)
        .maxTimeMS(15_000)
        .lean()) as Row[]
      return rows.map(row => ({ ...row, key: row[key] }))
    },
    match: async (filters, keys, now) => {
      const meta = await directory.meta()
      if (!meta) throw new Error(`${prefix} catalogue is unavailable`)
      const freshDays = Number(meta.freshDays) || directory.freshDays
      const where = await directory.where(filters, now, freshDays)
      const rows = (await model
        .find({ $and: [where, { [key]: { $in: keys } }] })
        .select(directory.projection)
        .maxTimeMS(15_000)
        .lean()) as Row[]
      return directory.keep ? rows.filter(row => directory.keep!(row, filters)) : rows
    },
    build: (row): RentalAlertCandidate | null => {
      const price = money(row.price, row.currency)
      const id = row[key]
      if (typeof id !== 'string' || !GOODS_ID.test(id) || !price) return null
      const page = directory.page?.(row) ?? ''
      const url = typeof row.url === 'string' ? row.url : ''
      const link = !page && HTTPS.test(url) ? { link: url } : {}
      return candidate(prefix + id, row, price, page, directory.facts(row), link)
    },
  }
}

const metaOf =
  (model: AnyModel, key: string): ListingAlertSource['meta'] =>
  async () =>
    (await model
      .findOne({ key })
      .select({ _id: 0, generatedAt: 1, freshDays: 1, meta: 1 })
      .lean()) as Row | null

const computerMeta: ListingAlertSource['meta'] = async () => {
  const doc = await metaOf(ComputerMetaModel, COMPUTER_META_ID)()
  return doc && { generatedAt: doc.generatedAt, freshDays: computerCoverageOf(doc.meta)?.freshDays }
}

/**
 * What the reading of an advert's own page, its photos or the comparison with the others adds hours
 * after it was first seen: «una notebook con RTX» may only be known to be one by then.
 */
const COMPUTER_MARKS: readonly ListingAlertMark[] = [
  ...[
    'cpuBrand',
    'cpuFamily',
    'cpu.slug',
    'cpu.year',
    'gpuSlug',
    'gpuModel',
    'gpuDedicated',
    'gpu.vramGb',
    'ramGb',
    'ramType',
    'hasSsd',
    'storageGb',
    'screenInches',
    'line',
    'brand',
    'condition',
    'sellerType',
    'department',
    'includes.monitor',
    'server.fit',
    'power.averageW',
    'opportunity',
  ].map(path => ({ path })),
  { path: 'specCount', known: value => Number(value) >= 3 },
  { path: 'opportunity.tier', known: value => value === 'solida' },
  {
    path: 'valuation.verdict',
    known: value => (COMPUTER_BELOW_VERDICTS as readonly unknown[]).includes(value),
  },
]

const PC_MARKS: readonly ListingAlertMark[] = [
  { path: 'belowPct', known: value => Number(value) >= PC_GOOD_PRICE_PCT },
  { path: 'facts.socket' },
  { path: 'facts.ramType' },
]

const HOME_MARKS: readonly ListingAlertMark[] = [
  ...new Set(
    Object.values(EQUIPAR_FICHA_FILTROS).flatMap(groups =>
      groups.flatMap(group => [group.field, ...group.opciones.map(option => option.field)])
    )
  ),
]
  .filter((field): field is string => !!field)
  .map(field => ({ path: equiparFichaPath(field) }))

const MOBILITY_MARKS: readonly ListingAlertMark[] = [
  ...['rangeKm', 'maxSpeedKmh', 'motorW', 'maxLoadKg', 'weightKg', 'wheelInches'].map(field => ({
    path: `specs.${field}`,
  })),
  ...Object.values(MONOPATIN_RASGO_CAMPOS).map(({ field }) => ({ path: field })),
  // «Sólo con ficha técnica»: some fact read from the advert's own table or description.
  {
    path: 'specs.from',
    known: value =>
      Object.values((value as Row | null) ?? {}).some(from =>
        ['ficha', 'descripcion'].includes(String(from))
      ),
  },
]

const retail = (
  vertical: RetailProductosVertical,
  directory: Pick<Goods, 'prefix' | 'model' | 'marks'> & {
    meta: () => Promise<{ generatedAt: string | null }>
  }
): ListingAlertSource => {
  const where = (filters: Record<string, string>, now: number) =>
    equiparProductosMatch(equiparProductosNormalize(filters, vertical), equiparProductosCutoff(now))
  return goods({
    ...directory,
    key: 'listingId',
    published: now => ({ ...PUBLISHED, lastSeen: { $gte: equiparProductosCutoff(now) } }),
    projection: EQUIPAR_PRODUCTOS_PROJECTION,
    where,
    criteria: filters => where(filters, 0),
    freshDays: 0,
    // `sync_equipar.ts` and `sync_movilidad.ts` save the run first and the adverts after it.
    settleMs: 15 * 60_000,
    facts: raw => {
      const row = raw as EquiparListingDoc & { specs?: unknown }
      return [
        text(row.categoryLabel, 60),
        EQUIPAR_CONDICION_LABELS[row.condition === 'used' ? 'usado' : 'nuevo'],
        ...monopatinSpecChips(monopatinSpecsPublic(row.specs), row.category).slice(0, 3),
        row.source === 'store' ? text(row.sellerName, 60) : EQUIPAR_SOURCE_LABELS[row.source],
        text(row.location, 60),
      ]
    },
  })
}

const computerCriteria: Goods['criteria'] = filters => {
  const query = computerNormalizeQuery(filters)
  const match = computerMatch(query, day(0), 1)
  // What a game asks for lives in the database; which facts it looks at does not.
  return query.juego
    ? { $and: [match, { 'cpu.slug': 1, gpuModel: 1, 'gpu.vramGb': 1, ramGb: 1 }] }
    : match
}

export type GoodsAlertKind = Exclude<
  ListingAlertKind,
  'car-search' | 'moto-search' | 'sale-search' | 'part-search'
>

export const GOODS_ALERT_SOURCES: Record<GoodsAlertKind, ListingAlertSource> = {
  'computer-search': goods({
    prefix: 'pc:',
    model: ComputerCatalogModel,
    key: 'slug',
    meta: computerMeta,
    projection: COMPUTER_ROW_PROJECTION,
    where: (filters, now, freshDays) => computerMatchOf(filters, day(now), freshDays),
    criteria: computerCriteria,
    freshDays: COMPUTER_FRESH_DAYS_FALLBACK,
    marks: COMPUTER_MARKS,
    facts: raw => {
      const row = raw as ComputerPublicListing
      return [
        ...computerSpecChips(row).slice(0, 4),
        row.condition && COMPUTER_CONDITION_LABEL[row.condition],
        text(row.department, 60),
        computerOpportunityLine(row.opportunity)?.text,
      ]
    },
    page: row => computerAvisoPath(row.slug),
  }),
  'pcpart-search': goods({
    prefix: 'pcpart:',
    model: ComputerPartOfferModel,
    key: 'id',
    meta: metaOf(ComputerMetaModel, PC_BUILDS_ID),
    projection: { _id: 0, __v: 0 },
    where: (_filters, now) => ({
      lastSeen: { $gte: day(now - PC_OFFERS_FRESH_DAYS * 86_400_000) },
    }),
    keep: (row, filters) =>
      pcOfferMatches(pcWithFacts([row as PcStoredOffer])[0]!, pcOffersQuery(filters)),
    criteria: filters => ({
      ...(filters.buenas && { belowPct: 1 }),
      ...(filters.zocalo && { 'facts.socket': 1 }),
      ...(filters.ddr && { 'facts.ramType': 1 }),
    }),
    freshDays: PC_OFFERS_FRESH_DAYS,
    marks: PC_MARKS,
    facts: raw => {
      const offer = pcPublicOffer(pcWithFacts([raw as PcStoredOffer])[0]!)
      return [
        PC_ROLE_LABEL[offer.role],
        PC_OFFER_CONDITIONS[offer.condition === 'new' ? 'nuevo' : 'usado'],
        pcFactLine(offer),
        pcOfferDeal(offer)?.text,
        pcOfferSeller(offer),
      ]
    },
    page: row => pcOfferTarget(row as PcStoredOffer).to,
  }),
  'home-search': retail('equipar', {
    prefix: 'home:',
    model: EquiparListingModel,
    meta: equiparProductosMeta,
    marks: HOME_MARKS,
  }),
  'mobility-search': retail('movilidad', {
    prefix: 'mob:',
    model: MovilidadListingModel,
    meta: movilidadProductosMeta,
    marks: MOBILITY_MARKS,
  }),
  'mower-search': goods({
    prefix: 'mower:',
    model: CortacespedListingModel,
    key: 'listingId',
    meta: metaOf(CortacespedMetaModel, CORTACESPED_META_ID),
    published: () => PUBLISHED,
    projection: CORTACESPED_ROW_PROJECTION as Record<string, 0 | 1>,
    where: (filters, now, freshDays) =>
      cortacespedMatch(cortacespedNormalizeQuery(filters), day(now), freshDays),
    freshDays: CORTACESPED_FRESH_DAYS_FALLBACK,
    facts: raw => {
      const row = raw as CortacespedPublicListing
      return [
        CORTACESPED_KIND_LABEL[row.kind],
        row.condition === 'used' ? 'Usada' : 'Nueva',
        ...cortacespedSpecChips(row).slice(0, 3),
        cortacespedSourceLine(row),
        text(row.department, 60),
      ]
    },
  }),
  'solar-search': goods({
    prefix: 'solar:',
    model: SolarListingModel,
    key: 'listingId',
    meta: metaOf(SolarMetaModel, SOLAR_EQ_META_ID),
    published: () => PUBLISHED,
    projection: SOLAR_EQ_PROJECTION,
    where: (_filters, now, freshDays) => solarEquipmentFresh(day(now), freshDays),
    keep: (row, filters) =>
      solarEquipmentMatches(row as SolarEquipment, solarEquipmentNormalize(filters)),
    freshDays: SOLAR_EQ_FRESH_DAYS_FALLBACK,
    facts: raw => {
      const row = raw as SolarEquipment
      return [
        SOLAR_EQ_KIND_LABEL[row.kind],
        ...solarEquipmentSpecs(row).slice(0, 3),
        solarEquipmentSeller(row),
      ]
    },
  }),
  'container-search': goods({
    prefix: 'cont:',
    model: ContenedorListingModel,
    key: 'listingId',
    meta: metaOf(ContenedorMetaModel, CONTENEDOR_META_ID),
    published: () => PUBLISHED,
    projection: CONTENEDOR_PROJECTION,
    where: (_filters, now, freshDays) => contenedorFresh(day(now), freshDays),
    keep: (raw, filters) => {
      const row = raw as ContenedorListing
      return (
        (row.kind === 'casa') === (contenedorScopeOf(filters.ambito) === 'casas') &&
        contenedorMatches(row, contenedorNormalize(filters))
      )
    },
    freshDays: CONTENEDOR_FRESH_DAYS_FALLBACK,
    facts: raw => {
      const row = raw as ContenedorListing
      return [
        contenedorKindLine(row),
        ...contenedorSpecs(row).slice(0, 3),
        contenedorPlace(row),
        contenedorSeller(row),
      ]
    },
  }),
  'tech-search': goods({
    prefix: 'tech:',
    model: TecnologiaListingModel,
    key: 'listingId',
    meta: metaOf(TecnologiaMetaModel, TECNOLOGIA_META_ID),
    published: () => PUBLISHED,
    projection: TECNOLOGIA_ROW_PROJECTION as Record<string, 0 | 1>,
    where: (filters, now, freshDays) =>
      isTecnologiaCategory(filters.categoria)
        ? tecnologiaMatch(
            tecnologiaNormalizeQuery(filters, filters.categoria),
            day(now),
            freshDays
          )
        : { _id: null },
    freshDays: TECNOLOGIA_FRESH_DAYS_FALLBACK,
    facts: raw => {
      const row = raw as TecnologiaPublicListing
      return [
        row.modelLabel || row.variantLabel,
        tecnologiaConditionLabel(row),
        ...tecnologiaSpecChips(row).slice(0, 3),
        tecnologiaSourceLine(row),
        text(row.department, 60),
      ]
    },
  }),
}
