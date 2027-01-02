import { advertFactsRow } from '../../utils/advertFacts'
import type {
  LandArea,
  LandCard,
  LandComparison,
  LandCoverage,
  LandCut,
  LandFacts,
  LandGrowth,
  LandKind,
  LandListing,
  LandOpportunity,
  LandPrice,
  LandRentCase,
  LandRentRange,
  LandSoil,
  LandSource,
  LandZone,
} from '../../utils/land'
import { publicAdvertiserMetadata, publicSellerName } from '../../utils/propertyAdvertiser'

/** A row of `landcatalog`, as the job writes it (LandRow, classes/terrenos/types.ts). */
export type StoredLand = Omit<
  LandListing,
  'photos' | 'pictures' | 'videoId' | 'twins' | 'compare'
> & {
  photos?: number
  pictures?: string[]
  /** Missing in the rows written before 2026-12-28. */
  videoId?: string | null
  twins: string[]
  compare: (LandComparison & { places: string[]; keys: string[] }) | null
  rank: number
}
/** `landmetas`, `key: 'uy-land'`. */
export interface StoredLandMeta extends Omit<LandCoverage, 'sources'> {
  usdUyu: number
  zones: LandZone[]
  sources: Array<{ source: LandSource; readAt: string }>
}

const safeUrl = (value: unknown): string | null => {
  if (typeof value !== 'string' || value.length > 2048) return null
  try {
    const url = new URL(value)
    return /^https?:$/.test(url.protocol) && !url.username && !url.password ? url.href : null
  } catch {
    return null
  }
}

/** These fields and no other; one the row does not have is `null`, as «no data» is everywhere. */
function pick<T extends object>(
  value: T | null | undefined,
  keys: ReadonlyArray<keyof T>
): T | null {
  if (!value) return null
  const picked: Partial<T> = {}
  for (const key of keys) picked[key] = value[key] ?? (null as T[keyof T])
  return picked as T
}
const PRICE: ReadonlyArray<keyof LandPrice> = ['usd', 'amount', 'currency', 'basis', 'from']
const AREA: ReadonlyArray<keyof LandArea> = ['m2', 'check']
const GEO: ReadonlyArray<keyof NonNullable<LandCard['geo']>> = ['lat', 'lng', 'precision', 'around']
const CUT: ReadonlyArray<keyof LandCut> = ['fromUsd', 'day', 'pct']
const SOIL: ReadonlyArray<keyof LandSoil> = ['category', 'instrument', 'flood', 'readAt']
const OPPORTUNITY: ReadonlyArray<keyof LandOpportunity> = ['level', 'reasons']
const FACTS: ReadonlyArray<keyof LandFacts> = [
  'frontM',
  'depthM',
  'corner',
  'water',
  'well',
  'power',
  'sewer',
  'paved',
  'fenced',
  'gated',
  'category',
  'fos',
  'fot',
  'heightM',
  'floors',
  'sea',
  'seaView',
  'financing',
  'swap',
  'subdividable',
  'coneat',
]
const COMPARE: ReadonlyArray<keyof LandComparison> = [
  'n',
  'sellers',
  'p25',
  'median',
  'p75',
  'expectedUsd',
  'gapPct',
  'spread',
  'minM2',
  'maxM2',
]
const RENT: ReadonlyArray<keyof LandRentCase> = [
  'bedrooms',
  'houseUsd',
  'houseM2',
  'houses',
  'roomUsdM2',
  'annual',
  'january',
  'place',
]
const RANGE: ReadonlyArray<keyof LandRentRange> = ['q25Usd', 'q75Usd', 'n']
const GROWTH: ReadonlyArray<keyof LandGrowth> = [
  'place',
  'own',
  'dwellings2011',
  'dwellings2023',
  'dwellingsPct',
  'builtSince2015Pct',
  'emptyPct',
  'emptyMedianM2',
]
const ZONE: ReadonlyArray<keyof LandZone> = [
  'key',
  'department',
  'place',
  'within',
  'lat',
  'lng',
  'adverts',
  'opportunities',
  'lots',
]
const LOTS: ReadonlyArray<keyof NonNullable<LandZone['lots']>> = [
  'n',
  'sellers',
  'p25UsdM2',
  'medianUsdM2',
  'p75UsdM2',
  'medianUsd',
  'medianM2',
]

/** How many photos of each advert travel with a list. */
export const LAND_CARD_PICTURES = 3
const pictures = (urls: readonly string[] | undefined): string[] =>
  (urls ?? []).map(safeUrl).filter(url => url !== null)

const rentCase = (rent: LandRentCase | null): LandRentCase | null =>
  rent
    ? {
        ...pick(rent, RENT)!,
        annual: pick(rent.annual, [...RANGE, 'rentUsd', 'summerMarket']),
        january: pick(rent.january, [...RANGE, 'usd']),
      }
    : null

/**
 * One card, rebuilt field by field down to the last object: a private field added to storage never
 * reaches an answer, and one that is missing reads as «no data». The keys of the comparables and the
 * twins stay out: a list does not use them. Neither does the contact: the permission to publish an
 * agency's is for homes (docs/app/PROPERTY_ADVERTISERS.md).
 */
export function landCard(row: StoredLand): LandCard {
  const { publicContact: _contact, ...advertiser } = publicAdvertiserMetadata(row)
  return {
    ...advertiser,
    key: row.key,
    source: row.source,
    url: safeUrl(row.url) ?? '',
    title: row.title ?? '',
    image: safeUrl(row.image),
    pictures: pictures(row.pictures ?? row.images?.slice(0, LAND_CARD_PICTURES)),
    photos: row.photos ?? row.images?.length ?? 0,
    kind: row.kind,
    price: pick(row.price, PRICE)!,
    area: pick(row.area, AREA),
    usdM2: row.usdM2 ?? null,
    building: row.building ?? null,
    builtM2: row.builtM2 ?? null,
    department: row.department,
    place: row.place ?? '',
    within: row.within ?? '',
    zone: row.zone ?? null,
    zones: row.zones ?? [],
    titlePlace: row.titlePlace ?? null,
    address: row.address ?? '',
    geo: pick(row.geo, GEO),
    sellerName: publicSellerName(row),
    sellerType: row.sellerType,
    facts: pick<Partial<LandFacts>>(row.facts ?? {}, FACTS) as LandFacts,
    advert: advertFactsRow(row.advert),
    conditions: row.conditions ?? [],
    publishedAt: row.publishedAt ?? null,
    firstSeen: row.firstSeen,
    freshAt: row.freshAt,
    lastSeen: row.lastSeen,
    cut: pick(row.cut, CUT),
    twins: row.twins?.length ?? 0,
    repeated: row.repeated ?? null,
    soil: pick(row.soil, SOIL),
    compare: pick<LandComparison>(row.compare, COMPARE),
    rent: rentCase(row.rent),
    growth: pick(row.growth, GROWTH),
    opportunity: pick(row.opportunity, OPPORTUNITY),
  }
}

/** The whole advert: with its text, its photos and every price it had. */
export function landListing(row: StoredLand): LandListing {
  return {
    ...landCard(row),
    description: row.description ?? '',
    images: pictures(row.images),
    videoId: /^[\w-]{11}$/.test(row.videoId ?? '') ? row.videoId! : null,
    history: (row.history ?? []).map(({ day, usd }) => ({ day, usd })),
  }
}

export const landZone = (zone: LandZone): LandZone => ({
  ...pick(zone, ZONE)!,
  lots: pick(zone.lots, LOTS),
})

export function landCoverage(meta: StoredLandMeta, cards: readonly LandCard[]): LandCoverage {
  const adverts = new Map<LandSource, number>()
  for (const { source } of cards) adverts.set(source, (adverts.get(source) ?? 0) + 1)
  const kinds: Record<LandKind, number> = { terreno: 0, chacra: 0, campo: 0 }
  for (const { kind } of cards) kinds[kind]++
  return {
    generatedAt: meta.generatedAt,
    total: cards.length,
    kinds,
    opportunities: pick(meta.opportunities, ['solid', 'exploratory', 'price', 'rent', 'growth'])!,
    compared: meta.compared,
    located: meta.located,
    sources: [...adverts].map(([source, count]) => ({
      source,
      adverts: count,
      readAt: meta.sources?.find(state => state.source === source)?.readAt ?? null,
    })),
  }
}
