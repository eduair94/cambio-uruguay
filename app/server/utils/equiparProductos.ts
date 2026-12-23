import {
  EQUIPAR_FUENTE_SOURCE,
  isEquiparPriceFlag,
  type EquiparListingDoc,
  type EquiparProductoPublic,
  type EquiparProductosQuery,
  type EquiparProductosSort,
  type EquiparQueryKey,
} from '../../utils/equiparProductos'
import { monopatinFichaMatch, monopatinSpecsPublic } from '../../utils/monopatinFicha'
import { equiparFichaMatch, equiparFichaPublic } from '../../utils/equiparFicha'
import { MONOPATIN_MODEL_SLUG_RE } from '../../utils/monopatinModelos'
import { photoUrlExpired } from '../../utils/photoSizes'

/** Same freshness window as `/api/equipar`: a listing not seen in 4 days is not on sale today. */
export const EQUIPAR_PRODUCTOS_STALE_DAYS = 4

export const equiparProductosCutoff = (now: number = Date.now()): string =>
  new Date(now - EQUIPAR_PRODUCTOS_STALE_DAYS * 86_400_000).toISOString().slice(0, 10)

/** A reader's free text is a literal, never a pattern. */
export const equiparEscapeRegex = (value: string): string =>
  value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The Mongo `$match` for one query. A row whose price is not one (`suspect`: "$ 1", or far under its
 * own market) is never mixed with the rest, because a directory sorted by "menor precio" would lead
 * with it: it is served only on its own, when the reader asks for those (`precio=dudoso`), and each
 * card says so. `unavailable: null` is unconditional: a Facebook item sold, reserved or paused
 * carries a mark (docs/app/FB_FOTOS.md), and `null` matches the live rows, which have no such field.
 * `ignore` drops one filter so a facet can count what each of its options would return with the OTHER
 * filters kept.
 */
export function equiparProductosMatch(
  query: EquiparProductosQuery,
  cutoff: string,
  ignore: ReadonlyArray<EquiparQueryKey> = []
): Record<string, unknown> {
  const skip = (key: EquiparQueryKey) => ignore.includes(key)
  const match: Record<string, unknown> = {
    suspect: query.precio === 'dudoso',
    unavailable: null,
    lastSeen: { $gte: cutoff },
  }
  if (query.categoria && !skip('categoria')) match.category = query.categoria
  if (query.categoria && query.variante && !skip('variante')) match.variant = query.variante
  if (query.condicion && !skip('condicion'))
    match.condition = query.condicion === 'usado' ? 'used' : 'new'
  if (query.fuente && !skip('fuente')) match.source = EQUIPAR_FUENTE_SOURCE[query.fuente]
  if (query.vendedor && !skip('vendedor')) match.sellerKey = query.vendedor
  if (query.marca && !skip('marca')) match.brandKey = query.marca
  if ((query.precioMin !== null || query.precioMax !== null) && !skip('precioMin')) {
    const range: Record<string, number> = {}
    if (query.precioMin !== null) range.$gte = query.precioMin
    if (query.precioMax !== null && !skip('precioMax')) range.$lte = query.precioMax
    if (Object.keys(range).length) match.priceUyu = range
  }
  if (query.q && !skip('q')) match.title = { $regex: equiparEscapeRegex(query.q), $options: 'i' }
  // Sólo monopatines (la vertical de movilidad): la ficha técnica, y los órdenes que no tienen
  // sentido sin el dato dejan afuera a quien no lo tiene, en vez de ponerlo primero.
  if (query.ficha && !skip('ficha')) Object.assign(match, monopatinFichaMatch(query.ficha, ignore))
  // Heladeras, lavarropas, televisores y aires (equipar): la ficha técnica, por la misma tabla de
  // filtros que dibuja el panel (utils/equiparFicha.ts).
  if (query.eqficha && !skip('eqficha'))
    Object.assign(match, equiparFichaMatch(query.eqficha, query.categoria, ignore))
  if (query.orden === 'precio_km') match.uyuPerKm = { $type: 'number' }
  if (query.orden === 'peso_asc') {
    match['specs.weightKg'] = {
      ...((match['specs.weightKg'] as Record<string, unknown>) ?? {}),
      $type: 'number',
    }
  }
  return match
}

export function equiparProductosSort(orden: EquiparProductosSort): Record<string, 1 | -1> {
  switch (orden) {
    case 'precio_desc':
      return { priceUyu: -1, listingId: 1 }
    case 'reciente':
      return { observedAt: -1, listingId: 1 }
    // Mongo pone los nulos al final en un orden descendente: un aviso sin autonomía va al fondo.
    case 'autonomia_desc':
      return { 'specs.rangeKm': -1, priceUyu: 1, listingId: 1 }
    case 'precio_km':
      return { uyuPerKm: 1, listingId: 1 }
    case 'peso_asc':
      return { 'specs.weightKg': 1, priceUyu: 1, listingId: 1 }
    default:
      return { priceUyu: 1, listingId: 1 }
  }
}

/** Card fields only; `suspect` travels as `priceFlag`, and `brandKey`, `channel`, `firstSeen` and the timestamps stay inside. */
export const EQUIPAR_PRODUCTOS_PROJECTION = {
  _id: 0,
  listingId: 1,
  category: 1,
  categoryLabel: 1,
  variant: 1,
  variantLabel: 1,
  tier: 1,
  rank: 1,
  condition: 1,
  source: 1,
  sellerKey: 1,
  sellerName: 1,
  brand: 1,
  title: 1,
  url: 1,
  image: 1,
  price: 1,
  currency: 1,
  priceUyu: 1,
  listPrice: 1,
  location: 1,
  freeShipping: 1,
  lastSeen: 1,
  specs: 1,
  uyuPerKm: 1,
  modelSlug: 1,
  ficha: 1,
  currencyInferred: 1,
  priceFlag: 1,
} as const

export function equiparProductoPublic(
  row: Partial<EquiparListingDoc> & {
    specs?: unknown
    uyuPerKm?: unknown
    modelSlug?: unknown
    ficha?: unknown
  },
  now: number = Date.now()
): EquiparProductoPublic {
  const specs = monopatinSpecsPublic(row.specs)
  const uyuPerKm =
    typeof row.uyuPerKm === 'number' && row.uyuPerKm > 0 ? Math.round(row.uyuPerKm) : null
  const extra: Pick<
    EquiparProductoPublic,
    'specs' | 'uyuPerKm' | 'modelSlug' | 'ficha' | 'currencyInferred' | 'priceFlag'
  > = {}
  if (row.currencyInferred === true) extra.currencyInferred = true
  if (isEquiparPriceFlag(row.priceFlag)) extra.priceFlag = row.priceFlag
  const ficha = equiparFichaPublic(row.ficha, String(row.category ?? ''))
  if (ficha) extra.ficha = ficha
  if (specs) extra.specs = specs
  if (uyuPerKm !== null) extra.uyuPerKm = uyuPerKm
  // Sólo monopatín: la página de su modelo (currency-movilidad-specs), si tiene una con forma válida.
  if (typeof row.modelSlug === 'string' && MONOPATIN_MODEL_SLUG_RE.test(row.modelSlug))
    extra.modelSlug = row.modelSlug
  return {
    ...extra,
    listingId: String(row.listingId ?? ''),
    category: String(row.category ?? ''),
    categoryLabel: String(row.categoryLabel ?? ''),
    variant: String(row.variant ?? ''),
    variantLabel: String(row.variantLabel ?? ''),
    tier: (row.tier ?? 'C') as EquiparProductoPublic['tier'],
    rank: typeof row.rank === 'number' ? row.rank : 999,
    condition: row.condition === 'used' ? 'used' : 'new',
    source: (row.source ?? 'store') as EquiparProductoPublic['source'],
    sellerKey: String(row.sellerKey ?? ''),
    sellerName: String(row.sellerName ?? ''),
    brand: String(row.brand ?? ''),
    title: String(row.title ?? ''),
    url: String(row.url ?? ''),
    // Una foto de Marketplace está firmada por unos días (`oe=`): vencida, el CDN contesta 403 y la
    // tarjeta mostraba una imagen rota (15 de 24 en /bicicletas-electricas-uruguay, 5/12/2026). Sin
    // foto, la tarjeta y la vista rápida dibujan el ícono de la categoría.
    image:
      typeof row.image === 'string' && row.image && !photoUrlExpired(row.image, now)
        ? row.image
        : null,
    price: Number(row.price ?? 0),
    currency: row.currency === 'USD' ? 'USD' : 'UYU',
    priceUyu: Number(row.priceUyu ?? 0),
    listPrice: typeof row.listPrice === 'number' ? row.listPrice : null,
    location: typeof row.location === 'string' && row.location ? row.location : null,
    freeShipping: typeof row.freeShipping === 'boolean' ? row.freeShipping : null,
    lastSeen: String(row.lastSeen ?? ''),
  }
}
