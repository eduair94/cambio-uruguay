// Lo que la ruta `/api/precios/store` le manda a la página de un local.
//
// Función pura por la misma razón que `preciosHubProjection.ts`: una proyección
// inline pierde campos en silencio, y ésta viaja en el HTML de cada visita, así
// que se nombra campo por campo lo que la página dibuja y nada más.

const str = (value: unknown): string =>
  typeof value === 'string' ? value.replace(/\s+/g, ' ').trim() : ''
const num = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null
const round4 = (value: number | null): number | null =>
  value === null ? null : Math.round(value * 10000) / 10000
const int = (value: unknown): number => {
  const n = Number(value)
  return Number.isFinite(n) ? Math.round(n) : 0
}

export interface PreciosStorePeer {
  storeId: number
  storeName: string
  department: string
  chain: string
  address: string
  ratio: number
  coverage: number
}

export interface PreciosStoreRow {
  articleId: number
  name: string
  unitRaw: string
  image: string | null
  price: number
  sourceDay: string
  promo: boolean
  freshness: string
  verdict: string
  median: number | null
  n: number | null
  vsMedian: number | null
}

export interface PreciosStorePayload {
  day: string | null
  store: {
    id: number
    name: string
    chain: string
    branch: string
    address: string
    locality: string
    department: string
    lat: number | null
    lon: number | null
    phone: string
    web: string
  } | null
  level: {
    ratio: number
    coverage: number
    rankNational: number
    rankedNational: number
    rankDepartment: number | null
    rankedDepartment: number
    rankChain: number | null
    rankedChain: number
  } | null
  rows: PreciosStoreRow[]
  counts: {
    declared: number
    current: number
    stale: number
    promo: number
    belowMedian: number
    atMedian: number
    aboveMedian: number
    latestDay: string | null
  }
  indexable: boolean
  chainPeers: PreciosStorePeer[]
  departmentPeers: PreciosStorePeer[]
  chainStores: number
  departmentStores: number
}

const peer = (row: any): PreciosStorePeer | null => {
  const ratio = num(row?.ratio)
  const storeId = Number(row?.storeId)
  if (ratio === null || !Number.isInteger(storeId)) return null
  return {
    storeId,
    storeName: str(row.storeName),
    department: str(row.department),
    chain: str(row.chain),
    address: str(row.address),
    ratio: round4(ratio) as number,
    coverage: round4(num(row.coverage) ?? 0) as number,
  }
}

const peers = (rows: unknown): PreciosStorePeer[] =>
  (Array.isArray(rows) ? rows : []).map(peer).filter((row): row is PreciosStorePeer => !!row)

export function preciosStorePayload(detail: any): PreciosStorePayload {
  const raw = detail?.store
  const id = Number(raw?.id)
  const store =
    raw && Number.isInteger(id) && id > 0
      ? {
          id,
          name: str(raw.name),
          chain: str(raw.chain),
          branch: str(raw.branch),
          address: str(raw.address),
          locality: str(raw.locality),
          department: str(raw.department),
          lat: num(raw.lat),
          lon: num(raw.lon),
          phone: str(raw.phone),
          web: str(raw.web),
        }
      : null

  const level = detail?.level
  const ratio = num(level?.ratio)
  const counts = detail?.counts ?? {}

  return {
    day: typeof detail?.day === 'string' ? detail.day : null,
    store,
    level:
      store && ratio !== null
        ? {
            ratio: round4(ratio) as number,
            coverage: round4(num(level.coverage) ?? 0) as number,
            rankNational: int(level.rankNational),
            rankedNational: int(level.rankedNational),
            rankDepartment: num(level.rankDepartment),
            rankedDepartment: int(level.rankedDepartment),
            rankChain: num(level.rankChain),
            rankedChain: int(level.rankedChain),
          }
        : null,
    rows: store
      ? (Array.isArray(detail?.rows) ? detail.rows : [])
          .filter((row: any) => num(row?.price) !== null && Number.isInteger(row?.articleId))
          .map((row: any) => ({
            articleId: row.articleId,
            name: str(row.name),
            unitRaw: str(row.unitRaw),
            image: str(row.image) || null,
            price: row.price,
            sourceDay: str(row.sourceDay),
            promo: Boolean(row.promo),
            freshness: str(row.freshness),
            verdict: str(row.verdict),
            median: num(row.median),
            n: num(row.n),
            vsMedian: round4(num(row.vsMedian)),
          }))
      : [],
    counts: {
      declared: int(counts.declared),
      current: int(counts.current),
      stale: int(counts.stale),
      promo: int(counts.promo),
      belowMedian: int(counts.belowMedian),
      atMedian: int(counts.atMedian),
      aboveMedian: int(counts.aboveMedian),
      latestDay: typeof counts.latestDay === 'string' ? counts.latestDay : null,
    },
    indexable: Boolean(store && detail?.indexable),
    chainPeers: store ? peers(detail?.chainPeers) : [],
    departmentPeers: store ? peers(detail?.departmentPeers) : [],
    chainStores: int(detail?.chainStores),
    departmentStores: int(detail?.departmentStores),
  }
}
