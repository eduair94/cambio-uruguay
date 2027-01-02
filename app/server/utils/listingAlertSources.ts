/**
 * Inventory and matching for the listing directories that are not rentals. Matching runs the
 * directory's own filter (freshness window included) restricted to the candidate keys, so an alert
 * never sends what the page would not show for the same search.
 */
import type { ListingAlertKind } from '../../utils/listingAlerts'
import type { RentalAlertCandidate, RentalAlertMoney } from '../../utils/rentalAlerts'
import { carKeyValid, carPath, carPercent, carsMatch, normalizeCarsQuery } from '../../utils/cars'
import {
  CAR_PARTS_PATH,
  CAR_PARTS_ROW_PROJECTION,
  carPartsCarLine,
  carPartsKindLine,
  carPartsMatch,
  carPartsNormalizeQuery,
  carPartsPlaceLine,
  carPartsSourceLine,
  carPartsYearsLine,
  type CarPartPublicListing,
} from '../../utils/carPartsDirectory'
import {
  MOTO_FRESH_DAYS_FALLBACK,
  MOTO_META_ID,
  motoCoverageOf,
  motoAvisoKeyValid,
  motoAvisoPath,
  motoDisplacementText,
  motoMatch,
  motoNormalizeQuery,
} from '../../utils/motos'
import { multiFilterMatch } from '../../utils/multiFilter'
import {
  PROPERTY_SALES_COLLATION,
  normalizePropertySalesQuery,
  propertySalePath,
  propertySaleValidKey,
} from '../../utils/propertySales'
import { propertySalesStages } from '../../utils/propertySalesQuery'
import { CarCatalogModel } from '../models/CarCatalog'
import { CarCatalogMetaModel } from '../models/CarCatalogMeta'
import { CarPartListingModel } from '../models/CarPartListing'
import { CarPartMetaModel } from '../models/CarPartMeta'
import { MotoCatalogModel } from '../models/MotoCatalog'
import { MotoCatalogMetaModel } from '../models/MotoCatalogMeta'
import {
  PropertySaleCatalogMetaModel,
  PropertySaleCatalogModel,
} from '../models/PropertySaleCatalog'
import { connectDb } from './db'
import { GOODS_ALERT_SOURCES } from './listingAlertGoods'
import {
  PAGE,
  candidate,
  count,
  criteriaPaths,
  knownMarks,
  money,
  present,
  scanFields,
  statedPrice,
  text,
  type ListingAlertMark,
  type ListingAlertSource,
  type Row,
} from './listingAlertKit'
import type { RentalAlertInventory } from './rentalAlertMatching'

const MATCH_CHUNK = 400

const year = (value: unknown) =>
  typeof value === 'number' && Number.isInteger(value) && value > 1900 ? String(value) : null

export function carAlertCandidate(row: Row): RentalAlertCandidate | null {
  const price = money(row.price, row.currency)
  if (typeof row.key !== 'string' || !carKeyValid(row.key) || !price) return null
  return candidate(`car:${row.key}`, row, price, carPath(row.key), [
    year(row.year),
    count(row.km, 'km'),
    text(row.department, 100),
    typeof row.opportunity?.gap === 'number' &&
      `${carPercent(row.opportunity.gap)} bajo la mediana de los autos iguales`,
  ])
}

/** The advert's own page on the site (since 2026-11-23), plus the original when it is ML Uruguay. */
const MOTO_PERMALINK =
  /^https:\/\/(?:(?:[a-z0-9-]+\.)*mercadolibre\.com\.uy\/\S*|www\.facebook\.com\/marketplace\/item\/\d{6,20}\/)$/i
export function motoAlertCandidate(row: Row): RentalAlertCandidate | null {
  const price = money(row.price, row.currency)
  if (typeof row.key !== 'string' || !/^[\w-]{1,80}$/.test(row.key) || !price) return null
  const permalink = typeof row.permalink === 'string' ? row.permalink : ''
  return candidate(
    `moto:${row.key}`,
    row,
    price,
    motoAvisoKeyValid(row.key) ? motoAvisoPath(row.key) : '/motos-usadas-uruguay',
    [
      year(row.year),
      // La misma marca que la página: una cilindrada estimada nunca se avisa como dato del aviso.
      typeof row.displacement === 'number' && row.displacement > 0
        ? motoDisplacementText({
            displacement: row.displacement,
            displacementBasis: row.displacementBasis ?? null,
          })
        : null,
      text(row.department, 100),
    ],
    MOTO_PERMALINK.test(permalink) && permalink.length <= 500 ? { link: permalink } : {}
  )
}

const SALE_TYPE: Record<string, string> = { casa: 'Casa', apartamento: 'Apartamento' }
export function saleAlertCandidate(row: Row): RentalAlertCandidate | null {
  const price = money(row.price?.amount, row.price?.currency)
  if (!propertySaleValidKey(row.key) || !price) return null
  const area = [row.areas?.built, row.areas?.total, row.areas?.reported].find(
    value => typeof value === 'number' && value > 0
  )
  const bedrooms =
    typeof row.bedrooms === 'number' && Number.isInteger(row.bedrooms) ? row.bedrooms : null
  const place = [text(row.neighborhood, 100) || text(row.locality, 100), text(row.department, 100)]
    .filter(Boolean)
    .join(', ')
  return candidate(
    `sale:${row.key}`,
    row,
    price,
    propertySalePath(row.key),
    [
      SALE_TYPE[row.propertyType],
      bedrooms === null ? null : bedrooms === 0 ? 'Monoambiente' : `${bedrooms} dorm.`,
      count(area, 'm²'),
      place,
    ],
    { neighborhood: text(row.neighborhood, 100), bedrooms }
  )
}

const PART_ID = /^[a-z]+-[\w-]{1,80}$/i
/** The five sources of the parts directory: any other address stays out of an email. */
const PART_ADVERT =
  /^https:\/\/(?:(?:www\.)?(?:autopartesgil\.com|grupoaler\.com|diegoradiadores\.com\.uy)|(?:[a-z0-9-]+\.)*mercadolibre\.com\.uy|www\.facebook\.com\/marketplace)\/\S*$/i
/** A part, or a car sold for parts. Without a price it still counts: finding it is the news. */
export function partAlertCandidate(row: Row): RentalAlertCandidate | null {
  if (typeof row.listingId !== 'string' || !PART_ID.test(row.listingId)) return null
  const part = row as CarPartPublicListing
  const car = carPartsCarLine(part)
  const years = carPartsYearsLine(part)
  const url = typeof row.url === 'string' ? row.url : ''
  return candidate(
    `part:${row.listingId}`,
    row,
    partPrice(row) ?? { amount: 0, currency: 'UYU' },
    CAR_PARTS_PATH,
    [
      carPartsKindLine(part),
      [car, years].filter(Boolean).join(' '),
      carPartsPlaceLine(part),
      carPartsSourceLine(part),
    ],
    PART_ADVERT.test(url) && url.length <= 500 ? { link: url } : {}
  )
}
/** `priceUyu` is null when the published price was a filler («1», «111»). */
const partPrice = (row: Row) => (row.priceUyu ? money(row.price, row.currency) : null)

const scanQuery = (after: string) => (after ? { key: { $gt: after } } : {})

/**
 * What an advert may get after its first appearance. The reading of its own page, the photos and the
 * comparison with the other adverts come in later runs, and until they do it fails the filter.
 */
const CAR_MARKS: readonly ListingAlertMark[] = [
  ...[
    'opportunity',
    'priceDrop',
    'km',
    'fuel',
    'transmission',
    'body.type',
    'size.type',
    'doors',
    'color',
    'department',
    'saleSpeed.tier',
    'parts.ease',
    'parts.cost',
    'review.score',
    'fuelEconomy.litersPer100Km',
    'ev.range.km',
    'ownership.patente.annualUyu',
    'ownership.monthly',
    'advert.says',
    'advert.financing',
  ].map(path => ({ path })),
  { path: 'dealerOffer.fit', known: value => value === 'debajo' },
  { path: 'opportunity.tier', known: value => value === 'strict' },
]
const MOTO_MARKS: readonly ListingAlertMark[] = [
  ...[
    'displacement',
    'type',
    'color',
    'km',
    'department',
    'specs.uniqueOwner',
    'priceDrop',
    'advert.says',
    'advert.financing',
  ].map(path => ({ path })),
  // The filter by band reads the exact figure only where there is no band: either one is the fact.
  { path: 'displacementBand', known: (band, row) => present(band) || present(row.displacement) },
]
/** The exact figure is a fact of its own only for a search by cc, not for one by band. */
const motoCriteria = (filters: Record<string, string>) => {
  const { cilindrada, ...query } = motoNormalizeQuery(filters)
  return {
    ...motoMatch({ ...query, cilindrada: '' }, '1970-01-01', 1),
    ...(cilindrada && { displacementBand: multiFilterMatch(cilindrada) }),
  }
}

const SOURCES: Record<ListingAlertKind, ListingAlertSource> = {
  ...GOODS_ALERT_SOURCES,
  'car-search': {
    prefix: 'car:',
    meta: async () =>
      (await CarCatalogMetaModel.findOne({ key: 'uy-cars' })
        .select({ _id: 0, generatedAt: 1, meta: 1 })
        .lean()) as Row | null,
    scan: async after =>
      (await CarCatalogModel.find(scanQuery(after))
        .select(scanFields('key', CAR_MARKS))
        .sort({ key: 1 })
        .limit(PAGE)
        .maxTimeMS(15_000)
        .lean()) as Row[],
    price: statedPrice,
    marks: CAR_MARKS,
    criteria: filters => carsMatch(normalizeCarsQuery(filters), new Date(0), 1),
    validKey: carKeyValid,
    match: async (filters, keys, now) => {
      const meta = await SOURCES['car-search'].meta()
      const freshDays = Number(meta?.meta?.freshDays)
      if (!(freshDays > 0)) throw new Error('Car catalogue is unavailable')
      const filter = carsMatch(normalizeCarsQuery(filters), new Date(now), freshDays)
      return (await CarCatalogModel.find({ ...filter, key: { $in: keys } })
        .select({ _id: 0 })
        .maxTimeMS(15_000)
        .lean()) as Row[]
    },
    build: carAlertCandidate,
  },
  'moto-search': {
    prefix: 'moto:',
    meta: async () =>
      (await MotoCatalogMetaModel.findOne({ key: MOTO_META_ID })
        .select({ _id: 0, generatedAt: 1, meta: 1 })
        .lean()) as Row | null,
    scan: async after =>
      (await MotoCatalogModel.find(scanQuery(after))
        .select(scanFields('key', MOTO_MARKS))
        .sort({ key: 1 })
        .limit(PAGE)
        .maxTimeMS(15_000)
        .lean()) as Row[],
    price: statedPrice,
    marks: MOTO_MARKS,
    criteria: motoCriteria,
    validKey: key => /^[\w-]{1,80}$/.test(key),
    match: async (filters, keys, now) => {
      const meta = await SOURCES['moto-search'].meta()
      if (!meta) throw new Error('Moto catalogue is unavailable')
      const freshDays = motoCoverageOf(meta.meta ?? null)?.freshDays ?? MOTO_FRESH_DAYS_FALLBACK
      const filter = motoMatch(
        motoNormalizeQuery(filters),
        new Date(now).toISOString().slice(0, 10),
        freshDays
      )
      return (await MotoCatalogModel.find({ ...filter, key: { $in: keys } })
        .select({ _id: 0 })
        .maxTimeMS(15_000)
        .lean()) as Row[]
    },
    build: motoAlertCandidate,
  },
  'sale-search': {
    prefix: 'sale:',
    meta: async () =>
      (await PropertySaleCatalogMetaModel.findOne({ key: 'uy-sales' })
        .select({ _id: 0, generatedAt: 1, usdUyu: 1 })
        .lean()) as Row | null,
    scan: async after =>
      (await PropertySaleCatalogModel.find(scanQuery(after))
        .select({ _id: 0, key: 1, 'price.amount': 1, 'price.currency': 1 })
        .sort({ key: 1 })
        .limit(PAGE)
        .maxTimeMS(15_000)
        .lean()) as Row[],
    price: row => money(row.price?.amount, row.price?.currency),
    validKey: propertySaleValidKey,
    match: async (filters, keys, now) => {
      const meta = await SOURCES['sale-search'].meta()
      if (!meta) throw new Error('Sale catalogue is unavailable')
      // `keys` restricts the directory pipeline itself; the 48-key cap only exists in the URL parser.
      const query = { ...normalizePropertySalesQuery(filters), keys }
      return (await PropertySaleCatalogModel.aggregate(
        propertySalesStages(query, Number(meta.usdUyu) || 0, now)
      )
        .collation(PROPERTY_SALES_COLLATION)
        .option({ maxTimeMS: 15_000 })) as Row[]
    },
    build: saleAlertCandidate,
  },
  'part-search': {
    prefix: 'part:',
    meta: async () =>
      (await CarPartMetaModel.findOne({ docId: 'public' })
        .select({ _id: 0, generatedAt: 1 })
        .lean()) as Row | null,
    scan: async after => {
      const rows = (await CarPartListingModel.find(after ? { listingId: { $gt: after } } : {})
        .select({ _id: 0, listingId: 1, price: 1, currency: 1, priceUyu: 1 })
        .sort({ listingId: 1 })
        .limit(PAGE)
        .maxTimeMS(15_000)
        .lean()) as Row[]
      return rows.map(row => ({ ...row, key: row.listingId }))
    },
    price: partPrice,
    validKey: key => PART_ID.test(key),
    match: async (filters, keys, now) => {
      const match = carPartsMatch(carPartsNormalizeQuery(filters), new Date(now).toISOString())
      return (await CarPartListingModel.find({ $and: [match, { listingId: { $in: keys } }] })
        .select(CAR_PARTS_ROW_PROJECTION)
        .maxTimeMS(15_000)
        .lean()) as Row[]
    },
    build: partAlertCandidate,
  },
}

/** Changing the marks of a kind changes what its ledger means: raise its version. */
const VERSION: Partial<Record<ListingAlertKind, number>> = { 'car-search': 3, 'moto-search': 2 }
/**
 * The facts of the text arrive when the job first writes them, hours after this code may be live. The
 * ledger starts again at that moment and not at the deploy: raised before, every old advert would get
 * «único dueño» as news and be mailed.
 */
const listingAlertAlgorithm = (kind: ListingAlertKind, meta: Row | null) =>
  `${kind}-v${VERSION[kind] ?? 1}${meta?.meta?.advertFacts ? '+advert' : ''}`

const usedPaths = new WeakMap<Record<string, string>, string[]>()
/**
 * Does this search look at that fact? Only then is it news that the advert got it: «una PC con RTX»
 * is told when the board is read, and the person who follows every computer is not told twice.
 */
export function listingAlertMarkUsed(
  kind: ListingAlertKind,
  filters: Record<string, string>,
  mark: string
): boolean {
  let paths = usedPaths.get(filters)
  if (!paths) {
    paths = criteriaPaths(SOURCES[kind].criteria?.(filters))
    usedPaths.set(filters, paths)
  }
  return paths.some(path => path === mark || path.startsWith(`${mark}.`))
}

/**
 * Was this observation made on what the directory still publishes? A publisher writes its rows
 * and only then the meta, so an unchanged `generatedAt` means nothing new to observe: without this
 * the parts directory (44.000 rows, one run a day) was read whole every ten minutes.
 */
export async function listingAlertInventoryUnchanged(
  kind: ListingAlertKind,
  seen: { algorithm: string; sourceVersion: string }
): Promise<boolean> {
  await connectDb()
  const meta = await SOURCES[kind].meta()
  if (seen.algorithm !== listingAlertAlgorithm(kind, meta)) return false
  const generatedAt = meta?.generatedAt
  return !!generatedAt && String(generatedAt) === seen.sourceVersion
}

/** Every key with its price, read between two identical catalogue versions. */
export async function readListingAlertInventory(
  kind: ListingAlertKind,
  guard: () => Promise<void> = async () => {}
): Promise<RentalAlertInventory> {
  await connectDb()
  const source = SOURCES[kind]
  const before = await source.meta()
  if (!before?.generatedAt) throw new Error(`${kind} inventory is unavailable`)
  const now = Date.now()
  const ids = new Set<string>()
  const marks = new Map<string, string[]>()
  const prices = new Map<string, RentalAlertMoney>()
  let after = ''
  for (;;) {
    await guard()
    const rows = await source.scan(after, now)
    for (const row of rows) {
      if (typeof row.key !== 'string' || !source.validKey(row.key)) continue
      const id = `${source.prefix}${row.key}`
      ids.add(id)
      const price = source.price(row)
      if (price) prices.set(id, price)
      const known = knownMarks(row, source.marks)
      if (known.length) marks.set(id, known)
    }
    if (rows.length < PAGE) break
    after = String(rows.at(-1)!.key)
  }
  const final = await source.meta()
  // Rows are written before the meta (`settleMs` is the exception): a moved version is a mixed read.
  if (before.generatedAt !== final?.generatedAt || !ids.size)
    throw new Error(`${kind} inventory changed during observation; retry later`)
  const settling = now - Date.parse(String(before.generatedAt)) < (source.settleMs ?? 0)
  return {
    ids: [...ids].sort(),
    prices,
    marks,
    algorithm: listingAlertAlgorithm(kind, before),
    // Read while the publisher may still be writing: a version that never matches, so the next run
    // reads it again until the rows are all there.
    sourceVersion: `${before.generatedAt}${settling ? '~early' : ''}`,
  }
}

export async function matchListingAlertCandidates(
  kind: ListingAlertKind,
  filters: Record<string, string>,
  candidateIds: string[],
  now = Date.now()
): Promise<RentalAlertCandidate[]> {
  const source = SOURCES[kind]
  const keys = [
    ...new Set(
      candidateIds
        .filter(id => id.startsWith(source.prefix))
        .map(id => id.slice(source.prefix.length))
        .filter(key => source.validKey(key))
    ),
  ]
  if (!keys.length) return []
  await connectDb()
  const result = new Map<string, RentalAlertCandidate>()
  for (let offset = 0; offset < keys.length; offset += MATCH_CHUNK)
    for (const row of await source.match(filters, keys.slice(offset, offset + MATCH_CHUNK), now)) {
      const built = source.build(row)
      if (built) result.set(built.id, built)
    }
  return [...result.values()]
}
