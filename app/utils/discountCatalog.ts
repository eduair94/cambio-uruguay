// El catálogo de descuentos con DOS fuentes: Bankos (la base, viva o de respaldo) y Tengui (el
// snapshot diario `kinguisnapshots` que escribe el job `currency-kingui`). Función pura: recibe los
// dos y devuelve un catálogo NUEVO con la forma de Bankos y campos agregados, así todas las rutas
// que ya leen esa forma (mapa, marcas, rubros, locales, análisis) ven la cobertura nueva sin
// conocer la segunda fuente.
//
// Reglas que no se negocian (docs/app/DESCUENTOS_FUENTES.md):
// - Nada de Bankos se pisa ni se muta: un par emisor+marca que Bankos ya trae conserva su texto,
//   sus días y sus ids; Tengui le AGREGA sus ofertas estructuradas al lado, con su fuente.
// - Cada nivel `{ productos, pct }` de una oferta es una oferta propia. No hay «máximo sintético».
// - La identidad viene resuelta por el job (`bankosBrandId`): acá no se compara ningún nombre.
// - Un dato que falta no se inventa: sin días no se afirma «todos los días», sin tipo de tarjeta
//   la oferta queda como elegibilidad no confirmada, sin coordenadas no hay pin.
// - Una oferta vencida o que todavía no empezó no entra.
import { BANKOS_BANK_BY_ID, BANKOS_CARDS } from './bankos'

export type { DiscountSourcesState, KinguiSourceState } from './bankos'

export type DiscountOfferKind = 'credit' | 'debit' | 'unknown'

/** Una oferta de UN nivel de producto, tal como la publica la fuente. */
export interface DiscountOffer {
  /** Estable entre corridas: id de la fuente + productos del nivel + tipo. */
  id: string
  bankId: string
  /** Los productos del nivel en palabras («Visa Infinite, Mastercard Black»), o la etiqueta de la fuente. */
  cardLabel: string
  /** Productos de ESTE nivel (ids del catálogo de productos de la fuente). */
  productIds: string[]
  /** Porcentaje de ESTE nivel. */
  percentage: number | null
  /** «2x1», «12 cuotas»: lo que no es un porcentaje. */
  extra: string | null
  /** El titular de la fuente, sin tocar. */
  text: string
  kind: DiscountOfferKind
  /** Días ISO (1 = lunes … 7 = domingo); null = todos los días o sin dato (ver `daysConfirmed`). */
  days: number[] | null
  /** false = la fuente no dice qué días: no se afirma «todos los días». */
  daysConfirmed: boolean
  startsAt: string | null
  endsAt: string | null
  /** El alcance que escribe la fuente («Maldonado», «18 de Julio 1906»), sin tocar. */
  branchScope: string | null
  /** Locales donde aplica una oferta con alcance; vacío = no se pudo resolver (sólo marca). */
  locationIds?: string[]
  termsUrl: string | null
  conditions: string[]
  history: unknown[]
  source: 'kingui'
}

export type DiscountSource = 'bankos' | 'kingui' | 'both'

/** Opiniones de UNA fuente: la nota y su volumen viajan juntos, nunca mezclados con otra fuente. */
export interface DiscountReviews {
  rating: number | null
  count: number
}

export interface CatalogBrand {
  brandId: string
  name: string
  avgRating?: number
  categories?: string[]
  keywords?: string[]
  source?: DiscountSource
  logoUrl?: string | null
  reviews?: DiscountReviews | null
  priceLevel?: number | null
  firstSeenAt?: string | null
  website?: string | null
  instagram?: string | null
  description?: string | null
  /** Lo que dice la ficha OFICIAL del emisor (dónde vale, teléfono), cuando el job la leyó. */
  officialListings?: OfficialListingInfo[]
}

/** La ficha oficial de un emisor para una marca (classes/kingui/official/: Club El País, BBVA, Santander, Scotiabank). */
export interface OfficialListingInfo {
  bankId: string
  url: string
  /** Hasta 10 direcciones, como las escribe el emisor. */
  places: string[]
  /** Cuántas direcciones publica en total (puede ser más que `places`). */
  placeCount: number
  /** Departamentos donde el emisor dice que vale, cuando publica territorio y no direcciones. */
  departments: string[]
  chainWide: boolean
  phone: string | null
}

/** El local lo publica la ficha oficial de un emisor y ninguna otra fuente lo tenía. */
export interface OfficialOrigin {
  bankId: string
  url: string
}

export interface CatalogLocation {
  locationId: string
  brandId: string
  location: { coordinates: [number, number] }
  rating?: number
  source?: 'bankos' | 'kingui'
  address?: string | null
  reviews?: DiscountReviews | null
  hours?: string | null
  /** La ficha del local en Google Maps, cuando la fuente la trae (`maps.google.com/?cid=…`). */
  mapsUrl?: string | null
  /** Sólo en locales que agregó la ficha oficial de un emisor. */
  official?: OfficialOrigin | null
}

export interface CatalogPair {
  creditDescription: string | null
  debitDescription: string | null
  hasCredit: boolean
  hasDebit: boolean
  availableDays: unknown | null
  /** De dónde sale el par: sin el campo, Bankos. */
  source?: DiscountSource
  /** Las ofertas estructuradas de Tengui para este emisor y esta marca. */
  offers?: DiscountOffer[]
  /** El par sólo aplica en estos locales (todas sus ofertas tienen alcance); vacío = sólo marca. */
  onlyLocationIds?: string[]
  /** La fuente no dice si es crédito o débito: se lista en los dos, sin confirmar. */
  kindUnconfirmed?: boolean
  /** La fuente no dice qué días rige: `availableDays` null NO afirma «todos los días». */
  daysUnconfirmed?: boolean
}

export interface CatalogData {
  brands: Record<string, CatalogBrand>
  locations: Record<string, CatalogLocation>
  bankBrands: Record<string, Record<string, CatalogPair>>
  brandLocations: Record<string, string[]>
}

// ── Lo que se lee del snapshot de Tengui (classes/kingui/types.ts es quien lo escribe) ──────────

export interface KinguiOfferInput {
  sourceId?: string | null
  bankId: string
  percentage: number | null
  extra: string | null
  cardLabel: string
  text: string
  days?: string[] | null
  startsAt?: string | null
  branchScope?: string | null
  termsUrl: string | null
  endsAt: string | null
  conditions: string[]
  levels?: unknown[]
  history?: unknown[]
}

export interface KinguiPointInput {
  address: string | null
  longitude: number
  latitude: number
  rating?: number | null
  reviewCount?: number | null
  hours?: string | null
  mapsUrl?: string | null
  official?: unknown
}

export interface KinguiBrandInput {
  id: string
  nativeId?: string | null
  name: string
  description?: string | null
  category: string
  subcategory: string | null
  subcategories?: string[]
  logoUrl: string | null
  rating: number | null
  reviewCount: number | null
  priceLevel: number | null
  points: KinguiPointInput[]
  website: string | null
  instagram: string | null
  firstSeenAt: string | null
  offers: KinguiOfferInput[]
  bankosBrandId?: string | null
  officialListings?: unknown
  /** Por emisor, los puntos [lng, lat] donde su ficha oficial dice que el beneficio NO vale. */
  officialExclusions?: unknown
}

export interface KinguiProductInput {
  id: string
  bankId: string
  name: string
  network: string | null
  level: string | null
  kind: string | null
}

export interface KinguiData {
  brands: KinguiBrandInput[]
  products: KinguiProductInput[]
}

export interface MergeStats {
  /** Marcas que Bankos no tiene. */
  newBrands: number
  /** De ésas, las que no traen ninguna coordenada (resultado de marca, sin pin). */
  newBrandsWithoutLocation: number
  /** Pares emisor+marca que Bankos no tiene. */
  newPairs: number
  /** Pares que están en las dos fuentes (conservan el texto de Bankos). */
  sharedPairs: number
  newLocations: number
  offers: number
  /** Ofertas sin tipo de tarjeta confirmado. */
  unknownKindOffers: number
  /** Ofertas con alcance por sucursal, y cuántas no se pudieron ubicar. */
  scopedOffers: number
  scopedUnresolved: number
  /** Ofertas vencidas o sin empezar, que no entraron. */
  notLiveOffers: number
  /** Ofertas de un emisor que el sitio no conoce. */
  unknownBankOffers: number
  /** Pares que la ficha oficial de su emisor limitó a algunos locales. */
  officialScopedPairs: number
  /** Locales que ningún emisor cubre después de la ficha oficial: no se muestran. */
  officialHiddenLocations: number
}

// ── Emisores ─────────────────────────────────────────────────────────────────────────────────

/** Los ids de emisor del snapshot que no coinciden con los del sitio. */
const BANK_ID_ALIASES: Readonly<Record<string, string>> = { elpais: 'clubelpais' }

export function siteBankId(sourceBankId: string): string | null {
  const id = BANK_ID_ALIASES[sourceBankId] ?? sourceBankId
  return BANKOS_BANK_BY_ID[id] ? id : null
}

/** Un producto de la fuente con el emisor y el tipo de tarjeta como los nombra el sitio. */
export interface SourceProductRow {
  id: string
  bankId: string
  kind: 'credit' | 'debit' | 'unknown'
  name: string
}

/**
 * El catálogo de productos de la fuente, para que la pantalla sepa si una oferta alcanza a TODAS
 * las tarjetas de un emisor o sólo a las que nombra. Un producto de un emisor que el sitio no
 * tiene no viaja.
 */
export function sourceProducts(
  products: readonly KinguiProductInput[] | null | undefined
): SourceProductRow[] {
  const out: SourceProductRow[] = []
  for (const product of products ?? []) {
    const bankId = product?.id ? siteBankId(product.bankId) : null
    if (!bankId) continue
    out.push({
      id: product.id,
      bankId,
      kind: ONLY_KIND_BY_BANK.get(bankId) ?? productKind(product.kind) ?? 'unknown',
      name: product.name || product.id,
    })
  }
  return out
}

/** Emisores con un solo medio de pago en el sitio: su tipo no depende de lo que diga la oferta. */
const ONLY_KIND_BY_BANK: ReadonlyMap<string, 'credit' | 'debit'> = (() => {
  const kinds = new Map<string, Set<'credit' | 'debit'>>()
  for (const card of BANKOS_CARDS) {
    const set = kinds.get(card.bankId) ?? new Set()
    set.add(card.type)
    kinds.set(card.bankId, set)
  }
  const out = new Map<string, 'credit' | 'debit'>()
  for (const [bankId, set] of kinds) if (set.size === 1) out.set(bankId, [...set][0]!)
  return out
})()

// ── Categorías ───────────────────────────────────────────────────────────────────────────────

export const DISCOUNT_CATEGORIES = [
  'Restaurantes',
  'Moda',
  'Otros',
  'Mercados',
  'Farmacias',
  'Hogar',
  'Cafeterías',
  'Ópticas',
  'Deporte',
  'Vehículos',
  'Librerías y Papelerías',
  'Tecnología',
  'Viajes',
  'Heladerías',
  'Jugueterías',
  'Mascotas',
  'Cines',
] as const
export type DiscountCategory = (typeof DISCOUNT_CATEGORIES)[number]

/**
 * Rubro de Tengui → categoría del sitio. Tabla explícita: lo que no está acá va a «Otros», nunca a
 * una categoría elegida por parecido. El subrubro manda sobre el rubro (una heladería está en
 * «Gastronomía», pero el sitio tiene «Heladerías»).
 */
export const KINGUI_SUBCATEGORY_MAP: Readonly<Record<string, DiscountCategory>> = {
  Restaurantes: 'Restaurantes',
  'Bares y cervecerías': 'Restaurantes',
  Delivery: 'Restaurantes',
  'Cafés y panaderías': 'Cafeterías',
  'Heladerías y dulces': 'Heladerías',
  Supermercados: 'Mercados',
  'Almacenes y mercados': 'Mercados',
  Carnicerías: 'Mercados',
  'Vinos y bebidas': 'Mercados',
  Farmacias: 'Farmacias',
  Mujer: 'Moda',
  Hombre: 'Moda',
  Niños: 'Moda',
  Calzado: 'Moda',
  Deportiva: 'Moda',
  'Joyas y relojes': 'Moda',
  'Accesorios y valijas': 'Moda',
  'Hogar y deco': 'Hogar',
  'Construcción y ferretería': 'Hogar',
  'Muebles y colchones': 'Hogar',
  Librerías: 'Librerías y Papelerías',
  Papelerías: 'Librerías y Papelerías',
  'Gimnasios y clubes': 'Deporte',
  'Tiendas de deporte': 'Deporte',
  'Deporte en vivo': 'Deporte',
  'Repuestos y servicios': 'Vehículos',
  'Combustible y peajes': 'Vehículos',
  'Alquiler de autos': 'Vehículos',
  Hoteles: 'Viajes',
  'Agencias y pasajes': 'Viajes',
  Traslados: 'Viajes',
  Cines: 'Cines',
  // Sin categoría equivalente en el sitio: explícitos para que la prueba de cobertura los vea.
  'Cursos e institutos': 'Otros',
  'Peluquerías y estética': 'Otros',
  'Perfumerías y cosmética': 'Otros',
  Parques: 'Otros',
  Teatro: 'Otros',
}

export const KINGUI_CATEGORY_MAP: Readonly<Record<string, DiscountCategory>> = {
  Gastronomía: 'Restaurantes',
  Restaurantes: 'Restaurantes',
  'Supermercados y mercados': 'Mercados',
  'Moda y accesorios': 'Moda',
  'Deco y hogar': 'Hogar',
  Ópticas: 'Ópticas',
  'Deporte y bienestar': 'Deporte',
  'Viajes y turismo': 'Viajes',
  'Auto y transporte': 'Vehículos',
  Mascotas: 'Mascotas',
  Jugueterías: 'Jugueterías',
  Tecnología: 'Tecnología',
  // «Salud y belleza» sin subrubro no es una farmacia; «Librerías y educación» sin subrubro
  // puede ser un instituto; «Entretenimiento» sin subrubro no es un cine.
  'Salud y belleza': 'Otros',
  'Librerías y educación': 'Otros',
  Entretenimiento: 'Otros',
  Otros: 'Otros',
}

/** La categoría del sitio para una marca de Tengui. Lo desconocido es «Otros». */
export function discountCategoryFor(
  brand: Pick<KinguiBrandInput, 'category' | 'subcategory' | 'subcategories'>
): DiscountCategory {
  const subs = brand.subcategories?.length
    ? brand.subcategories
    : brand.subcategory
      ? [brand.subcategory]
      : []
  for (const sub of subs) {
    const hit = KINGUI_SUBCATEGORY_MAP[sub]
    if (hit && hit !== 'Otros') return hit
  }
  return KINGUI_CATEGORY_MAP[brand.category] ?? 'Otros'
}

// ── Utilidades chicas ────────────────────────────────────────────────────────────────────────

/** Hash corto y estable (dos FNV-1a de 32 bits). No es criptográfico: sólo arma ids. */
export function shortHash(text: string): string {
  let a = 0x811c9dc5
  let b = 0x9747b28c
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i)
    a = Math.imul(a ^ code, 0x01000193)
    b = Math.imul(b ^ code, 0x5bd1e995)
    b ^= b >>> 13
  }
  return (a >>> 0).toString(36) + (b >>> 0).toString(36)
}

const fold = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()

const finite = (value: unknown): number | null =>
  typeof value === 'number' && Number.isFinite(value) ? value : null

const ISO_DAY = /^\d{4}-\d{2}-\d{2}/

/** ¿La oferta rige hoy? Una fecha ilegible no la saca: sólo una fecha clara y pasada (o futura). */
export function offerIsLive(
  offer: Pick<KinguiOfferInput, 'startsAt' | 'endsAt'>,
  today: string
): boolean {
  const end = typeof offer.endsAt === 'string' && ISO_DAY.test(offer.endsAt) ? offer.endsAt : null
  if (end && end.slice(0, 10) < today) return false
  const start =
    typeof offer.startsAt === 'string' && ISO_DAY.test(offer.startsAt) ? offer.startsAt : null
  return !(start && start.slice(0, 10) > today)
}

const DAY_NUMBER: Readonly<Record<string, number>> = {
  lun: 1,
  mar: 2,
  mie: 3,
  jue: 4,
  vie: 5,
  sab: 6,
  dom: 7,
}

/** Días de Tengui → ISO. Los siete = null con `confirmed`; sin lista = null SIN confirmar. */
export function offerDays(days: string[] | null | undefined): {
  days: number[] | null
  confirmed: boolean
} {
  if (!Array.isArray(days) || !days.length) return { days: null, confirmed: false }
  const numbers = [...new Set(days.map(day => DAY_NUMBER[day]))].filter(
    (n): n is number => typeof n === 'number'
  )
  // Un día que no se entiende deja toda la lista sin confirmar: no se publica una restricción a medias.
  if (numbers.length !== new Set(days).size) return { days: null, confirmed: false }
  if (numbers.length === 7) return { days: null, confirmed: true }
  return { days: numbers.sort((a, b) => a - b), confirmed: true }
}

/** Metros entre dos puntos [lng, lat]. */
export function metersBetween(a: [number, number], b: [number, number]): number {
  const rad = Math.PI / 180
  const dLat = (b[1] - a[1]) * rad
  const dLng = (b[0] - a[0]) * rad
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * rad) * Math.cos(b[1] * rad) * Math.sin(dLng / 2) ** 2
  return 2 * 6_371_000 * Math.asin(Math.sqrt(h))
}

// ── Tipo de tarjeta ──────────────────────────────────────────────────────────────────────────

const productKind = (kind: string | null | undefined): 'credit' | 'debit' | null =>
  kind === 'credito' ? 'credit' : kind === 'debito' ? 'debit' : null

const SAYS_CREDIT = /\bcr[eé]dito\b/i
const SAYS_DEBIT = /\bd[eé]bito\b/i

/**
 * El nombre de un producto como lo lee quien mira su tarjeta de débito. Itaú tiene una «Visa
 * Infinite» y una «Volar» de crédito y otras dos de DÉBITO con el mismo nombre en la fuente, y la
 * vista de Itaú débito decía «25% con Visa Infinite»: se lee como crédito (21/12/2026). El débito
 * lo dice; el crédito, que es lo que se entiende por defecto, queda como está. Un emisor con un
 * solo medio de pago (`kind` null) no necesita la aclaración.
 */
function productLabel(name: string | null | undefined, kind: DiscountOfferKind | null) {
  if (!name) return null
  return kind === 'debit' && !SAYS_DEBIT.test(name) ? `${name} débito` : name
}

/** Lo que el titular y las condiciones dicen EXPLÍCITAMENTE. «Tarjeta» sola no dice nada. */
export function kindsFromText(texts: readonly string[]): Array<'credit' | 'debit'> {
  const all = texts.join(' \n ')
  const out: Array<'credit' | 'debit'> = []
  if (SAYS_CREDIT.test(all)) out.push('credit')
  if (SAYS_DEBIT.test(all)) out.push('debit')
  return out
}

// ── Proyección de una oferta ─────────────────────────────────────────────────────────────────

interface LevelInput {
  products: string[]
  pct: number | null
}

function levelsOf(offer: KinguiOfferInput): LevelInput[] {
  const out: LevelInput[] = []
  for (const raw of Array.isArray(offer.levels) ? offer.levels : []) {
    if (!raw || typeof raw !== 'object') continue
    const level = raw as { products?: unknown; productos?: unknown; pct?: unknown }
    const list = Array.isArray(level.products)
      ? level.products
      : Array.isArray(level.productos)
        ? level.productos
        : []
    const products = list.filter((id): id is string => typeof id === 'string' && !!id)
    if (products.length) out.push({ products, pct: finite(level.pct) })
  }
  return out
}

export interface ProjectContext {
  /** id de producto → producto de la fuente. */
  products: ReadonlyMap<string, KinguiProductInput>
  /** El tipo que Bankos publica para el mismo emisor y la misma marca, si es uno solo. */
  bankosKind?: 'credit' | 'debit' | null
}

/**
 * Una oferta de Tengui → una `DiscountOffer` por nivel y por tipo de tarjeta.
 *
 * El tipo se resuelve en este orden: los productos del nivel, lo que el texto dice explícitamente,
 * el tipo de Bankos para el mismo par, y si nada alcanza queda `unknown`.
 */
export function projectOffer(
  offer: KinguiOfferInput,
  bankId: string,
  brandId: string,
  context: ProjectContext
): DiscountOffer[] {
  const { days, confirmed } = offerDays(offer.days)
  const baseId =
    (typeof offer.sourceId === 'string' && offer.sourceId) ||
    `x${shortHash([bankId, brandId, offer.percentage ?? '', offer.extra ?? '', fold(offer.text || offer.cardLabel)].join('|'))}`
  const shared = {
    bankId,
    extra: offer.extra || null,
    text: offer.text || '',
    days,
    daysConfirmed: confirmed,
    startsAt: offer.startsAt || null,
    endsAt: offer.endsAt || null,
    branchScope: offer.branchScope || null,
    termsUrl: offer.termsUrl || null,
    conditions: Array.isArray(offer.conditions) ? offer.conditions : [],
    history: Array.isArray(offer.history) ? offer.history : [],
    source: 'kingui' as const,
  }
  const only = ONLY_KIND_BY_BANK.get(bankId) ?? null
  const out: DiscountOffer[] = []
  const push = (
    kind: DiscountOfferKind,
    productIds: string[],
    percentage: number | null,
    label: string
  ) => {
    const productPart = productIds.length ? shortHash([...productIds].sort().join('+')) : 'all'
    let id = `${baseId}~${productPart}~${kind[0]}`
    const twins = out.filter(other => other.id === id || other.id.startsWith(`${id}#`))
    // La fuente a veces repite un nivel entero: es la misma oferta. Con otro porcentaje son dos.
    if (twins.some(other => other.percentage === percentage)) return
    if (twins.length) id = `${id}#${twins.length + 1}`
    out.push({
      ...shared,
      id,
      cardLabel: label,
      productIds,
      percentage,
      kind,
    })
  }

  const levels = levelsOf(offer)
  if (levels.length) {
    for (const level of levels) {
      // Un nivel puede juntar productos de crédito y de débito: son dos ofertas, una por tipo.
      const byKind = new Map<DiscountOfferKind, string[]>()
      for (const productId of level.products) {
        const kind = only ?? productKind(context.products.get(productId)?.kind) ?? 'unknown'
        byKind.set(kind, [...(byKind.get(kind) ?? []), productId])
      }
      for (const [kind, productIds] of byKind) {
        const names = productIds
          .map(id => productLabel(context.products.get(id)?.name, only ? null : kind))
          .filter((name): name is string => !!name)
        push(kind, productIds, level.pct, [...new Set(names)].join(', ') || offer.cardLabel || '')
      }
    }
    return out
  }

  const label = offer.cardLabel || ''
  if (only) {
    push(only, [], offer.percentage, label)
    return out
  }
  // La etiqueta de la tarjeta también lo dice («Visa Infinite crédito»): sin ella la oferta quedaba
  // `unknown` y se listaba también para quien sólo tiene el débito.
  const said = kindsFromText([offer.text || '', label, ...shared.conditions])
  if (said.length) {
    for (const kind of said) push(kind, [], offer.percentage, label)
    return out
  }
  push(context.bankosKind ?? 'unknown', [], offer.percentage, label)
  return out
}

// ── Texto para las pantallas que todavía leen la forma de Bankos ─────────────────────────────

/**
 * El texto de UN medio de pago para un par que sólo publica Tengui.
 *
 * Sale de los datos de la oferta, no de adivinar: con un solo porcentaje se escribe ese; con varios
 * (uno por producto) se escribe «Hasta N%», que el lector de `bankosBenefit` trata como techo y no
 * como el número de cualquier tarjeta.
 */
export function legacyTextFor(offers: readonly DiscountOffer[]): string | null {
  if (!offers.length) return null
  const percentages = [
    ...new Set(offers.map(o => o.percentage).filter((p): p is number => p !== null)),
  ]
  const top = [...offers].sort((a, b) => (b.percentage ?? -1) - (a.percentage ?? -1))[0]!
  const unconfirmed = offers.every(o => o.kind === 'unknown')
  const note = unconfirmed ? ' (crédito o débito sin confirmar: mirá las bases)' : ''
  const titular = top.text.trim()
  if (!percentages.length) {
    const lead = titular || top.extra
    if (!lead) return null
    // «2x1» delante de un titular que ya lo dice sería repetirlo.
    const saysExtra = !top.extra || !titular || fold(titular).includes(fold(top.extra))
    return `${saysExtra ? lead : `${top.extra}. ${titular}`}${note}`
  }
  const max = Math.max(...percentages)
  const number = String(max).replace('.', ',')
  if (percentages.length > 1) {
    const tail = titular && !titular.includes('%') ? `. ${titular}` : ''
    return `Hasta ${number}% de descuento según la tarjeta${tail}${note}`
  }
  // El titular ya dice el número: va tal cual. Si no, el número adelante y el titular como detalle.
  if (new RegExp(`(^|\\D)${number.replace(',', '[.,]')}\\s*%`).test(titular)) {
    return `${titular}${note}`
  }
  const extra = top.extra && !fold(titular).includes(fold(top.extra)) ? ` · ${top.extra}` : ''
  return `${number}% de descuento${extra}${titular ? `. ${titular}` : ''}${note}`
}

/** Los días del par: la unión; si alguna oferta rige todos los días o no dice cuáles, null. */
function legacyDays(offers: readonly DiscountOffer[]): number[] | null {
  const union = new Set<number>()
  for (const offer of offers) {
    if (!offer.days) return null
    offer.days.forEach(day => union.add(day))
  }
  return union.size && union.size < 7 ? [...union].sort((a, b) => a - b) : null
}

// ── Alcance por sucursal ─────────────────────────────────────────────────────────────────────

const DEPARTMENTS = [
  'Artigas',
  'Canelones',
  'Cerro Largo',
  'Colonia',
  'Durazno',
  'Flores',
  'Florida',
  'Lavalleja',
  'Maldonado',
  'Montevideo',
  'Paysandú',
  'Río Negro',
  'Rivera',
  'Rocha',
  'Salto',
  'San José',
  'Soriano',
  'Tacuarembó',
  'Treinta y Tres',
].map(fold)

const DEPARTMENT_MARK = 'departamento de '

/** El departamento que nombra el final de una dirección («…, Departamento de Maldonado»). */
export function departmentOfAddress(address: string | null | undefined): string | null {
  const text = (address ?? '').trim().replace(/,\s*uruguay$/i, '')
  const at = text.toLowerCase().lastIndexOf(DEPARTMENT_MARK)
  const tail = at < 0 ? '' : text.slice(at + DEPARTMENT_MARK.length)
  const name = tail.includes(',') ? '' : fold(tail)
  return DEPARTMENTS.includes(name) ? name : null
}

interface PlacedPoint {
  locationId: string
  address: string | null
}

/**
 * Los locales donde aplica una oferta con alcance, o [] si no se puede decir con precisión.
 *
 * Un departamento se resuelve por el departamento de la dirección. Otro texto sólo cuenta si es una
 * dirección o una localidad (trae un número o más de una palabra) y la dirección del local lo
 * contiene: «Centro» o «Ii» no ubican nada.
 */
export function resolveBranchScope(scope: string, points: readonly PlacedPoint[]): string[] {
  const wanted = fold(scope).replace(/^departamento de /, '')
  if (!wanted) return []
  if (DEPARTMENTS.includes(wanted)) {
    return points.filter(p => departmentOfAddress(p.address) === wanted).map(p => p.locationId)
  }
  if (!/\d/.test(wanted) && !wanted.includes(' ')) return []
  return points.filter(p => p.address && fold(p.address).includes(wanted)).map(p => p.locationId)
}

// ── La fusión ────────────────────────────────────────────────────────────────────────────────

/**
 * A menos de esto de un local que Bankos ya tiene de la misma marca, un punto de Tengui es el
 * MISMO local geocodificado distinto, no una sucursal nueva. Medido el 19/12/2026 sobre los 3.581
 * puntos de marcas compartidas: 1.835 caen a ≤10 m, 779 entre 10 y 150 m (la misma dirección con
 * otro número de puerta, el mismo shopping) y 822 a más de 500 m. Un pin duplicado es peor que
 * una sucursal vecina sin pin.
 */
export const SAME_STORE_METERS = 300
/** Con esta cercanía la dirección de Tengui se le puede atribuir al local de Bankos. */
const SAME_POINT_METERS = 15

export const emptyMergeStats = (): MergeStats => ({
  newBrands: 0,
  newBrandsWithoutLocation: 0,
  newPairs: 0,
  sharedPairs: 0,
  newLocations: 0,
  offers: 0,
  unknownKindOffers: 0,
  scopedOffers: 0,
  scopedUnresolved: 0,
  notLiveOffers: 0,
  unknownBankOffers: 0,
  officialScopedPairs: 0,
  officialHiddenLocations: 0,
})

const validCoordinates = (point: KinguiPointInput): boolean =>
  Number.isFinite(point.longitude) &&
  Number.isFinite(point.latitude) &&
  Math.abs(point.latitude) <= 90 &&
  Math.abs(point.longitude) <= 180

/** Sólo un enlace https de Google Maps: la página lo publica como botón. */
export function googleMapsLink(value: unknown): string | null {
  if (typeof value !== 'string' || !value.trim()) return null
  try {
    const url = new URL(value.trim())
    if (url.protocol !== 'https:') return null
    const host = url.hostname.toLowerCase()
    if (host === 'maps.google.com' || host === 'maps.app.goo.gl') return url.toString()
    if ((host === 'google.com' || host === 'www.google.com') && url.pathname.startsWith('/maps'))
      return url.toString()
    return null
  } catch {
    return null
  }
}

/** La ficha oficial tal como la guardó el job, revisada campo por campo (viene de la base). */
export function officialListingsOf(raw: unknown): OfficialListingInfo[] {
  if (!Array.isArray(raw)) return []
  const out: OfficialListingInfo[] = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const url = typeof r.url === 'string' && /^https:\/\//i.test(r.url) ? r.url : null
    const bankId = typeof r.bankId === 'string' ? (BANK_ID_ALIASES[r.bankId] ?? r.bankId) : null
    if (!url || !bankId) continue
    const allPlaces = (Array.isArray(r.places) ? r.places : []).filter(
      (p): p is string => typeof p === 'string' && !!p.trim()
    )
    const places = allPlaces.slice(0, 10).map(p => p.trim().slice(0, 200))
    const departments = (Array.isArray(r.departments) ? r.departments : [])
      .filter((d): d is string => typeof d === 'string' && !!d.trim())
      .map(d => d.trim().slice(0, 40))
      .slice(0, 19)
    const phone = typeof r.phone === 'string' && r.phone.trim() ? r.phone.trim().slice(0, 60) : null
    out.push({
      bankId,
      url,
      places,
      placeCount: allPlaces.length,
      departments,
      chainWide: r.chainWide === true,
      phone,
    })
  }
  return out
}

/** El origen oficial de un punto que agregó el job, revisado (viene de la base). */
export function officialOriginOf(raw: unknown): OfficialOrigin | null {
  if (!raw || typeof raw !== 'object') return null
  const r = raw as Record<string, unknown>
  const url = typeof r.url === 'string' && /^https:\/\//i.test(r.url) ? r.url : null
  const bankId = typeof r.bankId === 'string' ? siteBankId(r.bankId) : null
  return url && bankId ? { bankId, url } : null
}

/** Las exclusiones por emisor que escribió el job, revisadas: emisor del sitio y puntos válidos. */
export function officialExclusionsOf(
  raw: unknown
): Array<{ bankId: string; points: Array<[number, number]> }> {
  if (!Array.isArray(raw)) return []
  const out: Array<{ bankId: string; points: Array<[number, number]> }> = []
  for (const item of raw) {
    if (!item || typeof item !== 'object') continue
    const r = item as Record<string, unknown>
    const bankId = typeof r.bankId === 'string' ? siteBankId(r.bankId) : null
    if (!bankId || !Array.isArray(r.points)) continue
    const points = r.points.filter(
      (p): p is [number, number] =>
        Array.isArray(p) &&
        p.length === 2 &&
        Number.isFinite(p[0]) &&
        Number.isFinite(p[1]) &&
        Math.abs(p[0]) <= 180 &&
        Math.abs(p[1]) <= 90
    )
    if (points.length) out.push({ bankId, points })
  }
  return out
}

/**
 * La ficha oficial del emisor es la última palabra sobre DÓNDE vale su beneficio. El job dejó, por
 * emisor, los puntos donde su ficha dice que no; acá cada par de ese emisor pasa a valer sólo en
 * los demás locales de la marca (`onlyLocationIds`, el mismo mecanismo que el alcance por
 * sucursal), también si el par es de Bankos. Un local que después de eso ningún emisor cubre se
 * saca de la marca: no tiene descuento que mostrar. Nunca modifica un objeto de Bankos.
 */
function applyOfficialExclusions(
  sources: readonly KinguiBrandInput[],
  data: CatalogData,
  stats: MergeStats
): void {
  for (const source of sources) {
    const exclusions = officialExclusionsOf(source?.officialExclusions)
    if (!exclusions.length) continue
    const brandId = source.bankosBrandId || source.id
    const ids = data.brandLocations[brandId] ?? []
    if (!ids.length) continue
    const coordsOf = (id: string) => data.locations[id]?.location?.coordinates
    let changed = false
    for (const { bankId, points } of exclusions) {
      const pair = data.bankBrands[bankId]?.[brandId]
      if (!pair) continue
      const excluded = new Set(
        ids.filter(id => {
          const coords = coordsOf(id)
          return (
            Array.isArray(coords) &&
            points.some(point => metersBetween(coords, point) <= SAME_POINT_METERS)
          )
        })
      )
      if (!excluded.size) continue
      const base = pair.onlyLocationIds ?? ids
      const next = base.filter(id => !excluded.has(id))
      if (next.length === base.length) continue
      // Los mapas por emisor ya son copias (mergeDiscountSources): el par se reemplaza, no se edita.
      data.bankBrands[bankId]![brandId] = { ...pair, onlyLocationIds: next }
      stats.officialScopedPairs++
      changed = true
    }
    if (!changed) continue
    const pairs = Object.values(data.bankBrands)
      .map(map => map?.[brandId])
      .filter((pair): pair is CatalogPair => !!pair)
    const covered = ids.filter(id =>
      pairs.some(pair => !pair.onlyLocationIds || pair.onlyLocationIds.includes(id))
    )
    if (covered.length === ids.length) continue
    stats.officialHiddenLocations += ids.length - covered.length
    data.brandLocations[brandId] = covered
  }
}

const reviewsOf = (rating: unknown, count: unknown): DiscountReviews | null => {
  const total = finite(count)
  if (!total || total <= 0) return null
  return { rating: finite(rating), count: total }
}

/** El tipo que Bankos publica para un par, si es exactamente uno. */
function bankosKindOf(pair: CatalogPair | undefined): 'credit' | 'debit' | null {
  if (!pair) return null
  const credit = !!(pair.hasCredit && pair.creditDescription)
  const debit = !!(pair.hasDebit && pair.debitDescription)
  return credit === debit ? null : credit ? 'credit' : 'debit'
}

/**
 * Bankos + Tengui → un catálogo nuevo con la forma de Bankos.
 *
 * Sin Tengui devuelve el MISMO objeto de Bankos (la salida es idéntica a la de antes y los índices
 * memoizados sobre ese objeto siguen sirviendo). Con Tengui, ningún objeto de Bankos se modifica.
 */
export function mergeDiscountSources(
  bankos: CatalogData,
  kingui: KinguiData | null | undefined,
  options: { today: string }
): { data: CatalogData; stats: MergeStats } {
  const stats = emptyMergeStats()
  if (!kingui?.brands?.length) return { data: bankos, stats }

  const products = new Map((kingui.products ?? []).map(product => [product.id, product]))
  const brands: CatalogData['brands'] = { ...bankos.brands }
  const locations: CatalogData['locations'] = { ...bankos.locations }
  const brandLocations: CatalogData['brandLocations'] = { ...bankos.brandLocations }
  const bankBrands: CatalogData['bankBrands'] = {}
  for (const [bankId, map] of Object.entries(bankos.bankBrands ?? {}))
    bankBrands[bankId] = { ...map }

  const seenBrands = new Set<string>()
  for (const source of kingui.brands) {
    if (!source || typeof source.name !== 'string' || !Array.isArray(source.offers)) continue

    const live: Array<{ offer: KinguiOfferInput; bankId: string }> = []
    for (const offer of source.offers) {
      const bankId = siteBankId(offer?.bankId)
      if (!bankId) {
        stats.unknownBankOffers++
        continue
      }
      if (!offerIsLive(offer, options.today)) {
        stats.notLiveOffers++
        continue
      }
      live.push({ offer, bankId })
    }
    if (!live.length) continue

    const brandId = source.bankosBrandId || source.id
    // Dos marcas de Tengui sobre el mismo id sería un cruce ambiguo del job: la segunda no entra.
    if (!brandId || seenBrands.has(brandId)) continue
    seenBrands.add(brandId)
    const known = bankos.brands?.[brandId]

    // ── Locales ──
    const existingIds = known ? (bankos.brandLocations?.[brandId] ?? []) : []
    const existing = existingIds
      .map(id => ({ id, coords: bankos.locations?.[id]?.location?.coordinates }))
      .filter((l): l is { id: string; coords: [number, number] } => Array.isArray(l.coords))
    const placed: PlacedPoint[] = []
    const added: string[] = []
    const addedCoords: Array<[number, number]> = []
    for (const point of Array.isArray(source.points) ? source.points : []) {
      if (!point || !validCoordinates(point)) continue
      const coords: [number, number] = [point.longitude, point.latitude]
      let nearest: { id: string; meters: number } | null = null
      for (const location of existing) {
        const meters = metersBetween(coords, location.coords)
        if (!nearest || meters < nearest.meters) nearest = { id: location.id, meters }
      }
      if (nearest && nearest.meters <= SAME_STORE_METERS) {
        if (nearest.meters <= SAME_POINT_METERS) {
          placed.push({ locationId: nearest.id, address: point.address })
          const current = locations[nearest.id]!
          // A cinco metros es el mismo local: le presta lo que a Bankos le falta, nunca lo pisa.
          const lent: Partial<CatalogLocation> = {}
          if (!current.address && point.address) lent.address = point.address
          const mapsUrl = googleMapsLink(point.mapsUrl)
          if (!current.mapsUrl && mapsUrl) lent.mapsUrl = mapsUrl
          if (Object.keys(lent).length) locations[nearest.id] = { ...current, ...lent }
        }
        continue
      }
      // El mismo punto dos veces en la fuente no son dos locales.
      if (addedCoords.some(other => metersBetween(coords, other) <= SAME_POINT_METERS)) continue
      const locationId = `kingui-${shortHash(`${brandId}|${coords[0].toFixed(5)}|${coords[1].toFixed(5)}`)}`
      if (locations[locationId]) continue
      const rating = finite(point.rating)
      const official = officialOriginOf(point.official)
      locations[locationId] = {
        locationId,
        brandId,
        location: { coordinates: coords },
        ...(rating && rating > 0 ? { rating } : {}),
        source: 'kingui',
        address: point.address || null,
        reviews: reviewsOf(point.rating, point.reviewCount),
        hours: point.hours || null,
        mapsUrl: googleMapsLink(point.mapsUrl),
        ...(official ? { official } : {}),
      }
      added.push(locationId)
      addedCoords.push(coords)
      placed.push({ locationId, address: point.address })
      stats.newLocations++
    }
    if (added.length || !known) brandLocations[brandId] = [...existingIds, ...added]

    // ── Marca ──
    const reviews = reviewsOf(source.rating, source.reviewCount)
    const extras = {
      logoUrl: source.logoUrl || null,
      reviews,
      priceLevel: finite(source.priceLevel),
      firstSeenAt: source.firstSeenAt || null,
      website: source.website || null,
      instagram: source.instagram || null,
      description: source.description || null,
      officialListings: officialListingsOf(source.officialListings),
    }
    if (known) {
      brands[brandId] = { ...known, ...extras, source: 'both' }
    } else {
      const rating = finite(source.rating)
      brands[brandId] = {
        brandId,
        name: source.name,
        ...(rating && rating > 0 ? { avgRating: rating } : {}),
        categories: [discountCategoryFor(source)],
        keywords: [],
        ...extras,
        source: 'kingui',
      }
      stats.newBrands++
      if (!brandLocations[brandId]!.length) stats.newBrandsWithoutLocation++
    }

    // ── Ofertas, por emisor ──
    const byBank = new Map<string, DiscountOffer[]>()
    for (const { offer, bankId } of live) {
      const pair = bankos.bankBrands?.[bankId]?.[brandId]
      const projected = projectOffer(offer, bankId, brandId, {
        products,
        bankosKind: bankosKindOf(pair),
      })
      for (const item of projected) {
        if (item.branchScope) {
          stats.scopedOffers++
          item.locationIds = resolveBranchScope(item.branchScope, placed)
          if (!item.locationIds.length) stats.scopedUnresolved++
        }
        if (item.kind === 'unknown') stats.unknownKindOffers++
        stats.offers++
      }
      byBank.set(bankId, [...(byBank.get(bankId) ?? []), ...projected])
    }

    for (const [bankId, offers] of byBank) {
      const map = (bankBrands[bankId] ??= {})
      const pair = bankos.bankBrands?.[bankId]?.[brandId]
      if (pair) {
        // El par ya existe en Bankos: su texto y sus días no se tocan.
        map[brandId] = { ...pair, offers, source: 'both' }
        stats.sharedPairs++
        continue
      }
      const everywhere = offers.filter(o => !o.branchScope)
      const scoped = offers.filter(o => o.branchScope)
      // Sin ninguna oferta general, el par vale sólo donde sus alcances se pudieron ubicar.
      const basis = everywhere.length ? everywhere : scoped
      const credit = basis.filter(o => o.kind !== 'debit')
      const debit = basis.filter(o => o.kind !== 'credit')
      const creditDescription = legacyTextFor(credit)
      const debitDescription = legacyTextFor(debit)
      if (!creditDescription && !debitDescription) continue
      map[brandId] = {
        creditDescription,
        debitDescription,
        hasCredit: !!creditDescription,
        hasDebit: !!debitDescription,
        availableDays: legacyDays(basis),
        source: 'kingui',
        offers,
        ...(everywhere.length
          ? {}
          : { onlyLocationIds: [...new Set(scoped.flatMap(o => o.locationIds ?? []))] }),
        ...(basis.every(o => o.kind === 'unknown') ? { kindUnconfirmed: true } : {}),
        ...(basis.some(o => !o.daysConfirmed) ? { daysUnconfirmed: true } : {}),
      }
      stats.newPairs++
    }
  }

  const data = { brands, locations, bankBrands, brandLocations }
  applyOfficialExclusions(kingui.brands, data, stats)
  return { data, stats }
}
