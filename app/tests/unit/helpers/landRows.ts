import type { LandCard, LandFacts, LandListing, LandZone } from '../../../utils/land'
import type { LandIndex } from '../../../utils/landSearch'
import {
  landCard,
  landListing,
  type StoredLand,
  type StoredLandMeta,
} from '../../../server/utils/landPublic'

/** The clock of every land test: the rows below were seen an hour before. */
export const LAND_NOW = Date.parse('2026-12-26T12:00:00.000Z')
const SEEN = '2026-12-26T11:00:00.000Z'

export const LAND_NO_FACTS: LandFacts = {
  frontM: null,
  depthM: null,
  corner: null,
  water: null,
  well: null,
  power: null,
  sewer: null,
  paved: null,
  fenced: null,
  gated: null,
  category: null,
  fos: null,
  fot: null,
  heightM: null,
  floors: null,
  sea: null,
  seaView: null,
  financing: null,
  swap: null,
  subdividable: null,
  coneat: null,
}

/** A row of `landcatalog`: a bare lot in La Barra that says little; each test adds what it is about. */
export function landRow({
  facts,
  ...over
}: Partial<Omit<StoredLand, 'facts'>> & { facts?: Partial<LandFacts> } = {}): StoredLand {
  const key = over.key ?? 'infocasas-1'
  return {
    key,
    source: 'infocasas',
    url: `https://www.infocasas.com.uy/terreno/${key}`,
    title: 'Terreno en venta',
    description: '',
    image: null,
    images: [],
    kind: 'terreno',
    price: { usd: 60_000, amount: 60_000, currency: 'USD', basis: 'total', from: false },
    area: { m2: 600, check: 'confirmed' },
    usdM2: 100,
    building: null,
    builtM2: null,
    department: 'Maldonado',
    place: 'La Barra',
    within: 'Punta del Este',
    zone: 'maldonado/la-barra',
    zones: ['maldonado/la-barra', 'maldonado/punta-del-este'],
    titlePlace: null,
    address: '',
    geo: null,
    sellerName: 'Inmobiliaria del Este',
    sellerType: 'inmobiliaria',
    advert: null,
    conditions: [],
    publishedAt: '2026-12-01',
    firstSeen: '2026-12-01T10:00:00.000Z',
    freshAt: '2026-12-01',
    lastSeen: SEEN,
    history: [],
    cut: null,
    twins: [],
    repeated: null,
    soil: null,
    compare: null,
    rent: null,
    growth: null,
    opportunity: null,
    rank: 0,
    ...over,
    facts: { ...LAND_NO_FACTS, ...facts },
  }
}
export const landCardOf = (over?: Parameters<typeof landRow>[0]): LandCard =>
  landCard(landRow(over))
export const landListingOf = (over?: Parameters<typeof landRow>[0]): LandListing =>
  landListing(landRow(over))

export const landComparison = (
  over: Partial<NonNullable<StoredLand['compare']>> = {}
): NonNullable<StoredLand['compare']> => ({
  n: 14,
  sellers: 9,
  p25: 120,
  median: 147,
  p75: 180,
  expectedUsd: 88_000,
  gapPct: 32,
  spread: 0.5,
  minM2: 400,
  maxM2: 900,
  places: ['La Barra'],
  keys: [],
  ...over,
})

export const landZoneOf = (key: string, over: Partial<LandZone> = {}): LandZone => ({
  key,
  department: 'Maldonado',
  place: key.split('/')[1]!,
  within: '',
  lat: -34.9,
  lng: -54.9,
  adverts: 1,
  opportunities: 0,
  lots: null,
  ...over,
})
export const LAND_ZONES = [
  landZoneOf('maldonado/la-barra', { place: 'La Barra', within: 'Punta del Este' }),
  landZoneOf('maldonado/punta-del-este', { place: 'Punta del Este', lat: -34.96, lng: -54.94 }),
]

export const landIndexOf = (
  rows: readonly LandCard[],
  zones: readonly LandZone[] = LAND_ZONES
): LandIndex => ({ rows, zones: new Map(zones.map(zone => [zone.key, zone])) })

export const landMeta = (over: Partial<StoredLandMeta> = {}): StoredLandMeta => ({
  generatedAt: '2026-12-26T11:30:00.000Z',
  total: 1,
  kinds: { terreno: 1, chacra: 0, campo: 0 },
  opportunities: { solid: 0, exploratory: 0, price: 0, rent: 0, growth: 0 },
  compared: 0,
  located: 0,
  usdUyu: 40,
  zones: LAND_ZONES,
  sources: [{ source: 'infocasas', readAt: '2026-12-26T11:00:00.000Z' }],
  ...over,
})
