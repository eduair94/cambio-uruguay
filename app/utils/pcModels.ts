// Las piezas de PC por modelo: `/componentes-pc-uruguay/<pieza>` y
// `/componentes-pc-uruguay/<pieza>/<modelo>`. Cuántas hay en venta de cada modelo, nuevas y usadas, y
// desde cuánto, contadas sobre las mismas ofertas que lista el directorio.
//
// Módulo PURO: sin Vue ni Nuxt.
import { computerUsd } from './computadoras'
import type { FaqItem } from './faqAnswers'
import { pickDescription, pickTitle } from './liveRateSeo'
import { multiFilterList, multiFilterOf } from './multiFilter'
import {
  PC_PARTS_PATH,
  PC_ROLES,
  PC_ROLE_TITLE,
  type PcOffer,
  type PcOfferFacts,
  type PcRole,
  type PcStatus,
  type PcStoredOffer,
} from './pcBuilder'

/** Los gabinetes no tienen modelo: su casillero abre el directorio. */
export type PcPieceRole = Exclude<PcRole, 'case'>

export interface PcPiece {
  role: PcPieceRole
  slug: string
  /** «placas de video», dentro de una frase. */
  plural: string
  singular: string
  /** El género de la pieza: «nueva» o «nuevo». */
  feminine: boolean
  /** Qué separa a un modelo de otro en esa pieza. */
  modelNoun: string
}
export const PC_PIECES: readonly PcPiece[] = Object.freeze([
  {
    role: 'gpu',
    slug: 'placas-de-video',
    plural: 'placas de video',
    singular: 'placa de video',
    feminine: true,
    modelNoun: 'modelo',
  },
  {
    role: 'cpu',
    slug: 'procesadores',
    plural: 'procesadores',
    singular: 'procesador',
    feminine: false,
    modelNoun: 'modelo',
  },
  {
    role: 'motherboard',
    slug: 'mothers',
    plural: 'mothers',
    singular: 'mother',
    feminine: true,
    modelNoun: 'chipset',
  },
  {
    role: 'ram',
    slug: 'memorias-ram',
    plural: 'memorias RAM',
    singular: 'memoria RAM',
    feminine: true,
    modelNoun: 'tamaño',
  },
  {
    role: 'storage',
    slug: 'discos',
    plural: 'discos',
    singular: 'disco',
    feminine: false,
    modelNoun: 'tamaño',
  },
  {
    role: 'psu',
    slug: 'fuentes',
    plural: 'fuentes',
    singular: 'fuente',
    feminine: true,
    modelNoun: 'potencia',
  },
  {
    role: 'cooler',
    slug: 'coolers',
    plural: 'coolers',
    singular: 'cooler',
    feminine: false,
    modelNoun: 'tipo',
  },
])
export const pcPieceOfSlug = (slug: string): PcPiece | null =>
  PC_PIECES.find(piece => piece.slug === slug) ?? null
export const pcPieceOfRole = (role: PcRole): PcPiece | null =>
  PC_PIECES.find(piece => piece.role === role) ?? null
export const pcPiecePath = (piece: Pick<PcPiece, 'slug'>): string =>
  `${PC_PARTS_PATH}/${piece.slug}`

// ── Qué es un modelo ───────────────────────────────────────────────────────

/**
 * El modelo de una oferta. Una placa junta sus variantes de memoria: la RTX 3060 de 8 y la de 12 GB
 * son `gpu:rtx-3060`, que es también lo que encuentra `?modelo=gpu:rtx-3060` en el directorio.
 */
export const pcModelKey = ({ role, slug }: Pick<PcOffer, 'role' | 'slug'>): string =>
  role === 'gpu' ? slug.replace(/-\d+gb$/, '') : slug

/** El nombre entero, con la marca: «NVIDIA RTX 3060». */
export const pcModelLabel = ({ role, label }: Pick<PcOffer, 'role' | 'label'>): string =>
  role === 'gpu' ? label.replace(/\s+\d+ GB$/, '') : label

/** Como se lo nombra en una lista de su pieza: «RTX 3060», «Core i5-12400F», «B760 (LGA1700)». */
export const pcModelName = (offer: Pick<PcOffer, 'role' | 'label'>): string =>
  pcModelLabel(offer).replace(/^(?:NVIDIA|AMD|Intel|Mother|Fuente) (?=\S)/, '')

/** El tramo de la dirección: `gpu:rtx-3060` es `rtx-3060`; `storage:nvme:1000`, `nvme-1tb`. */
export function pcModelSegment(key: string): string {
  const [role, ...rest] = key.split(':')
  const last = Number(rest.at(-1))
  const unit =
    role === 'psu'
      ? `${last}w`
      : last >= 1000 && role === 'storage'
        ? `${last / 1000}tb`
        : `${last}gb`
  const sized = ['psu', 'ram', 'storage'].includes(role ?? '') && last > 0
  return [...rest.slice(0, sized ? -1 : undefined), ...(sized ? [unit] : [])].join('-')
}
export function pcModelPath(key: string): string | null {
  const piece = PC_PIECES.find(row => key.startsWith(`${row.role}:`))
  return piece ? `${pcPiecePath(piece)}/${pcModelSegment(key)}` : null
}

const BRANDS: Readonly<Record<string, string>> = Object.freeze({
  nvidia: 'NVIDIA',
  amd: 'AMD',
  intel: 'Intel',
})

export interface PcStateCount {
  count: number
  /** El menor precio que cierra con los demás; null si ninguno alcanza para afirmarlo. */
  fromUsd: number | null
  medianUsd: number | null
  /** Por ese «desde» hay otra mejor por lo mismo o menos (`utils/pcBetter.ts`). */
  beaten: boolean
}
export interface PcModelRow {
  key: string
  segment: string
  label: string
  name: string
  brand: string | null
  total: number
  new: PcStateCount
  used: PcStateCount
  /** El menor de los dos estados. */
  fromUsd: number | null
  score: number | null
  socket: string | null
  ramType: string | null
  photo: string | null
  /** De qué aviso es la foto: si es de Marketplace, la copia propia la busca el servidor. */
  photoUrl: string | null
  /** Otra foto del mismo modelo, por si la primera no carga. */
  backup: string | null
}

/** Un precio del que se puede partir: cierra con los demás de su pieza y el aviso dice la moneda. */
export const pcUsable = (offer: PcOffer): boolean =>
  offer.credible && !offer.currencyInferred && offer.priceUsd > 0

/** Lo que dicen todos los avisos que lo dicen; null si no coinciden o ninguno lo dice. */
export function pcAgreed<T>(values: Iterable<T | null | undefined>): T | null {
  const said = new Set([...values].filter(value => value !== null && value !== undefined))
  return said.size === 1 ? ([...said][0] as T) : null
}

function stateCount(offers: readonly PcStoredOffer[]): PcStateCount {
  const usable = offers.filter(pcUsable)
  const medians = usable.map(offer => offer.medianUsd).filter((usd): usd is number => !!usd)
  return {
    count: offers.length,
    fromUsd: usable.length ? Math.min(...usable.map(offer => offer.priceUsd)) : null,
    // Las variantes de una placa tienen cada una su mediana: con más de una no hay «la» del modelo.
    medianUsd: pcAgreed(medians),
    beaten: false,
  }
}

/** Primero una foto de producto de una tienda; la de Marketplace, sólo si no hay otra. */
const PHOTO_ORDER = ['store', 'mercadolibre', 'facebook']
/** Las fotos de producto que guarda el job, por `slug` de la pieza. */
export type PcStockPhotos = Readonly<Record<string, string>>
function modelPhotos(
  offers: readonly PcStoredOffer[],
  stock: PcStockPhotos
): Pick<PcModelRow, 'photo' | 'photoUrl' | 'backup'> {
  const rank = (offer: PcStoredOffer) =>
    PHOTO_ORDER.indexOf(offer.source) + (offer.condition === 'new' ? 0 : 0.5)
  const shown = offers.filter(offer => offer.image).sort((a, b) => rank(a) - rank(b))
  const product = [
    ...shown.filter(offer => offer.source !== 'facebook').map(offer => offer.image!),
    ...offers.map(offer => stock[offer.slug]).filter(image => !!image),
  ] as string[]
  const photo = shown[0]?.image ?? product[0] ?? null
  return {
    photo,
    photoUrl: shown[0]?.url ?? null,
    backup: product.find(image => image !== photo) ?? null,
  }
}

/** Las ofertas de una pieza, por modelo. */
export function pcOffersByModel(
  offers: readonly PcStoredOffer[],
  role: PcPieceRole
): Map<string, PcStoredOffer[]> {
  const models = new Map<string, PcStoredOffer[]>()
  for (const offer of offers) {
    if (offer.role !== role) continue
    const key = pcModelKey(offer)
    const rows = models.get(key)
    if (rows) rows.push(offer)
    else models.set(key, [offer])
  }
  return models
}

export function pcModelRow(
  key: string,
  offers: readonly PcStoredOffer[],
  stock: PcStockPhotos = {}
): PcModelRow {
  const first = offers[0]!
  const fresh = stateCount(offers.filter(offer => offer.condition === 'new'))
  const used = stateCount(offers.filter(offer => offer.condition === 'used'))
  const froms = [fresh.fromUsd, used.fromUsd].filter((usd): usd is number => usd !== null)
  return {
    key,
    segment: pcModelSegment(key),
    label: pcModelLabel(first),
    name: pcModelName(first),
    brand: BRANDS[first.facts.brand ?? ''] ?? null,
    total: offers.length,
    new: fresh,
    used,
    fromUsd: froms.length ? Math.min(...froms) : null,
    score: first.score,
    socket: pcAgreed(offers.map(offer => offer.facts.socket)),
    // Una mother dice qué memoria lleva sólo si todos sus avisos dicen la misma (la B760 va con dos).
    ramType: pcAgreed(offers.map(offer => offer.facts.ramType)),
    ...modelPhotos(offers, stock),
  }
}

/** Los modelos de una pieza, el de más avisos primero. */
export const pcModelRows = (offers: readonly PcStoredOffer[], role: PcPieceRole): PcModelRow[] =>
  [...pcOffersByModel(offers, role)]
    .map(([key, rows]) => pcModelRow(key, rows))
    .sort((a, b) => b.total - a.total || a.name.localeCompare(b.name, 'es'))

/** Con menos avisos que esto un modelo va aparte, después de los que más se publican. */
export const PC_MODEL_TILE_MIN = 3
/** Con menos, mañana la página puede estar vacía: existe, pero no se ofrece en Google. */
export const PC_MODEL_INDEX_MIN = 8
export const pcModelIndexable = (row: Pick<PcModelRow, 'total' | 'fromUsd'>): boolean =>
  row.total >= PC_MODEL_INDEX_MIN && row.fromUsd !== null
const PC_PIECE_INDEX_MIN = 20
export const pcPieceIndexable = (rows: readonly Pick<PcModelRow, 'total'>[]): boolean =>
  rows.reduce((sum, row) => sum + row.total, 0) >= PC_PIECE_INDEX_MIN

// ── Filtros y orden de la lista de modelos ─────────────────────────────────

export const PC_MODEL_SORTS = Object.freeze([
  { value: 'avisos', title: 'Más avisos' },
  { value: 'precio', title: 'Más baratos' },
  { value: 'rendimiento', title: 'Más rendimiento' },
  { value: 'relacion', title: 'Más rendimiento por dólar' },
] as const)
export type PcModelSort = (typeof PC_MODEL_SORTS)[number]['value']
/** Sólo el procesador y la placa tienen índice de rendimiento. */
export const pcScoredRole = (role: PcRole): boolean => role === 'cpu' || role === 'gpu'
export const pcModelSortsOf = (role: PcRole) =>
  PC_MODEL_SORTS.filter(sort => pcScoredRole(role) || !sort.value.startsWith('r'))

export interface PcModelsQuery {
  q: string
  /** Los de lista llevan varios valores separados por coma. */
  marca: string
  estado: string
  zocalo: string
  ddr: string
  orden: PcModelSort
}
const PC_STATES = ['nuevo', 'usado'] as const

export function pcModelsQuery(raw: Record<string, unknown>): PcModelsQuery {
  const text = (value: unknown) => String(Array.isArray(value) ? value[0] : (value ?? '')).trim()
  const orden = text(raw.orden)
  return {
    q: text(raw.q).slice(0, 60),
    marca: multiFilterOf(raw.marca, Object.keys(BRANDS)),
    estado: multiFilterOf(raw.estado, PC_STATES),
    zocalo: text(raw.zocalo)
      .split(',')
      .filter(value => /^[a-z0-9+]{2,10}$/i.test(value))
      .slice(0, 12)
      .join(','),
    ddr: multiFilterOf(raw.ddr, ['ddr5', 'ddr4', 'ddr3']),
    orden: PC_MODEL_SORTS.find(sort => sort.value === orden)?.value ?? 'avisos',
  }
}
export function pcModelsParams(query: PcModelsQuery): Record<string, string> {
  const out: Record<string, string> = {}
  for (const key of ['q', 'marca', 'estado', 'zocalo', 'ddr'] as const)
    if (query[key]) out[key] = query[key]
  if (query.orden !== 'avisos') out.orden = query.orden
  return out
}
export const pcModelsFiltered = (query: PcModelsQuery): boolean =>
  Object.keys(pcModelsParams({ ...query, orden: 'avisos' })).length > 0

/** «RTX3060», «rtx 3060» y «Rtx-3060» son lo mismo. */
const squash = (value: string) =>
  value
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '')

/** Lo que se escribe al lado del modelo y no dice cuál es: «placa de video geforce rtx 3060». */
const NOT_THE_MODEL = new Set(
  `placa placas tarjeta tarjetas video grafica graficas gpu geforce radeon procesador procesadores
   micro cpu memoria memorias ram disco discos fuente fuentes mother placamadre cooler de para pc`.split(
    /\s+/
  )
)

/** Todas las palabras de la búsqueda están en el nombre. */
export function pcModelMatches(label: string, search: string): boolean {
  // «480–512 GB» son los dos tamaños.
  const both = (value: string) => value.replace(/(\d{3})\s?[–-]\s?(\d{3}) ?gb/gi, '$1 GB $2 GB')
  const name = squash(both(label))
  const words = both(search)
    .replace(/(\d)\s+(gb|tb|w)\b/gi, '$1$2')
    .replace(/(\d)\s*watts?\b/gi, '$1w')
    .replace(/\bryzen(?=\d{4})/gi, 'ryzen ')
    .split(/[\s-]+/)
    .map(squash)
  return words.every(word => {
    if (name.includes(word) || NOT_THE_MODEL.has(word)) return true
    // El modelo de una placa reúne todas sus memorias: «12gb» no lo descarta.
    if (/^\d+gb$/.test(word)) return !/\d(?:gb|tb)/.test(name)
    return /^r[3579]$/.test(word) && name.includes(`ryzen${word[1]}`)
  })
}

type PcModelFacet = 'marca' | 'estado' | 'zocalo' | 'ddr'
const facetValues: Readonly<Record<PcModelFacet, (row: PcModelRow) => string[]>> = {
  marca: row => (row.brand ? [row.brand.toLowerCase()] : []),
  estado: row => PC_STATES.filter(state => row[state === 'nuevo' ? 'new' : 'used'].count > 0),
  zocalo: row => (row.socket ? [row.socket] : []),
  ddr: row => (row.ramType ? [row.ramType] : []),
}
const facetLabel = (facet: PcModelFacet, value: string): string =>
  facet === 'marca'
    ? (BRANDS[value] ?? value)
    : facet === 'estado'
      ? value === 'nuevo'
        ? 'Nuevo'
        : 'Usado'
      : value.toUpperCase()

export interface PcModelFacetList {
  key: PcModelFacet
  label: string
  options: Array<{ value: string; title: string; label: string }>
}
const FACET_NAMES: ReadonlyArray<[PcModelFacet, string]> = [
  ['estado', 'Estado'],
  ['marca', 'Marca'],
  ['zocalo', 'Socket'],
  ['ddr', 'Memoria'],
]
/** Los filtros que sirven en esta pieza: una lista de una sola opción no separa nada. */
export const pcModelFacets = (rows: readonly PcModelRow[]): PcModelFacetList[] =>
  FACET_NAMES.map(([key, label]) => {
    const counts = new Map<string, number>()
    for (const row of rows)
      for (const value of facetValues[key](row)) counts.set(value, (counts.get(value) ?? 0) + 1)
    const options = [...counts]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([value, count]) => {
        const name = facetLabel(key, value)
        return { value, label: name, title: `${name} (${count})` }
      })
    return { key, label, options }
  }).filter(facet => facet.options.length > 1)

/** Lo que se cuenta según el estado elegido: con «Usado», sólo las usadas. */
export function pcModelIn(row: PcModelRow, estado: string): PcStateCount {
  const states = multiFilterList(estado)
  if (states.length === 1) return row[states[0] === 'nuevo' ? 'new' : 'used']
  const cheapest = row.fromUsd !== null && row.fromUsd === row.used.fromUsd ? row.used : row.new
  return { ...cheapest, count: row.total, fromUsd: row.fromUsd }
}

export function pcFilterModels(rows: readonly PcModelRow[], query: PcModelsQuery): PcModelRow[] {
  const found = rows.filter(
    row =>
      pcModelMatches(row.label, query.q) &&
      FACET_NAMES.every(([key]) => {
        const wanted = multiFilterList(query[key])
        return !wanted.length || facetValues[key](row).some(value => wanted.includes(value))
      })
  )
  const value: Record<PcModelSort, (row: PcModelRow) => number | null> = {
    avisos: row => pcModelIn(row, query.estado).count,
    precio: row => {
      const { fromUsd } = pcModelIn(row, query.estado)
      return fromUsd === null ? null : -fromUsd
    },
    rendimiento: row => row.score,
    relacion: row => {
      const { fromUsd } = pcModelIn(row, query.estado)
      return row.score && fromUsd ? row.score / fromUsd : null
    },
  }
  const of = value[query.orden]
  // Lo que no tiene el dato por el que se ordena va al final.
  return found
    .map(row => ({ row, value: of(row) }))
    .sort((a, b) => (b.value ?? -Infinity) - (a.value ?? -Infinity) || b.row.total - a.row.total)
    .map(({ row }) => row)
}

// ── Respuestas de la API ───────────────────────────────────────────────────

export interface PcExample {
  key: string
  condition: 'new' | 'used'
}
export interface PcPieceResponse {
  status: PcStatus
  generatedAt: string
  /** Pesos por dólar con que se convirtieron estos precios. */
  usdUyu: number | null
  total: number
  models: PcModelRow[]
  /** El modelo con que abre el comparador; null en las piezas donde ninguna es «mejor». */
  example: PcExample | null
}

export interface PcVariant {
  slug: string
  /** «12 GB»; null: el aviso no dice cuánta memoria trae. */
  gb: number | null
  count: number
  fromUsd: number | null
}
export interface PcModelResponse {
  generatedAt: string
  usdUyu: number | null
  model: PcModelRow
  facts: PcOfferFacts
  /** Placas que se venden con distinta memoria. */
  variants: PcVariant[]
  /** Los más baratos que cierran con los demás, y después el resto. */
  offers: PcOffer[]
  /** Los que rinden parecido, o los demás tamaños de la misma pieza. */
  similar: PcModelRow[]
  indexable: boolean
}

export function pcVariants(offers: readonly PcStoredOffer[]): PcVariant[] {
  const groups = new Map<string, PcStoredOffer[]>()
  for (const offer of offers) groups.set(offer.slug, [...(groups.get(offer.slug) ?? []), offer])
  if (offers[0]?.role !== 'gpu' || groups.size < 2) return []
  return [...groups]
    .map(([slug, rows]) => ({
      slug,
      gb: Number(slug.match(/-(\d+)gb$/)?.[1]) || null,
      count: rows.length,
      fromUsd: stateCount(rows).fromUsd,
    }))
    .sort((a, b) => (a.gb ?? Infinity) - (b.gb ?? Infinity))
}

const SIMILAR = 8
export function pcSimilarModels(rows: readonly PcModelRow[], model: PcModelRow): PcModelRow[] {
  const others = rows.filter(row => row.key !== model.key && row.total >= PC_MODEL_TILE_MIN)
  if (model.score === null)
    return others.filter(row => !model.socket || row.socket === model.socket).slice(0, SIMILAR)
  const far = (row: PcModelRow) => Math.abs((row.score ?? Infinity) - model.score!)
  return others
    .filter(row => row.score !== null)
    .sort((a, b) => far(a) - far(b) || b.total - a.total)
    .slice(0, SIMILAR)
}

/** Pesos por dólar, según las propias ofertas: todas se convirtieron con la misma cotización. */
export function pcUsdUyu(offers: readonly PcStoredOffer[]): number | null {
  let best: PcStoredOffer | null = null
  // La más cara es la que menos pierde al redondear.
  for (const offer of offers) if (offer.priceUsd > (best?.priceUsd ?? 0)) best = offer
  return best ? Math.round((100 * best.priceUyu) / best.priceUsd) / 100 : null
}

// ── Textos ─────────────────────────────────────────────────────────────────

const number = (value: number) => value.toLocaleString('es-UY')
export const pcAdverts = (total: number): string =>
  total === 1 ? '1 aviso' : `${number(total)} avisos`

export const pcNewWord = (piece: PcPiece, total: number): string =>
  `${piece.feminine ? 'nueva' : 'nuevo'}${total === 1 ? '' : 's'}`
export const pcUsedWord = (piece: PcPiece, total: number): string =>
  `${piece.feminine ? 'usada' : 'usado'}${total === 1 ? '' : 's'}`

export const pcCapital = (value: string): string => value.charAt(0).toUpperCase() + value.slice(1)
export const pcPieceTitle = (piece: PcPiece): string =>
  pickTitle(
    [
      `${PC_ROLE_TITLE[piece.role]} en Uruguay: modelos y precios`,
      `${PC_ROLE_TITLE[piece.role]}: precios en Uruguay`,
    ],
    `${PC_ROLE_TITLE[piece.role]} en Uruguay`
  )
export const pcPieceDescription = (piece: PcPiece, view: PcPieceResponse | null): string => {
  const fallback = `Todos los ${piece.modelNoun === 'potencia' ? 'tamaños' : 'modelos'} de ${piece.plural} a la venta en Uruguay, cuántos avisos hay de cada uno y desde cuánto.`
  if (!view?.models.length) return fallback
  const howMany = piece.feminine ? 'cuántas' : 'cuántos'
  return pickDescription(
    `${number(view.total)} ${piece.plural} a la venta en Uruguay, ${pcNewWord(piece, 2)} y ${pcUsedWord(piece, 2)}: ${howMany} hay de cada ${piece.modelNoun} y desde cuánto.`,
    fallback
  )
}
/** «RTX 4060», «Memoria RAM 16 GB DDR4», «Mother B760 (LGA1700)»: se entiende sin la pieza al lado. */
export const pcModelHeading = (piece: PcPiece, row: Pick<PcModelRow, 'label'>): string =>
  piece.role === 'ram' ? `Memoria RAM ${row.label}` : row.label
export const pcModelTitle = (piece: PcPiece, row: PcModelRow): string => {
  const name = pcModelHeading(piece, row)
  return pickTitle(
    [
      row.fromUsd !== null && `${name} en Uruguay: desde ${computerUsd(row.fromUsd)}`,
      `${name} en Uruguay: precio`,
      `${name}: precio en Uruguay`,
    ],
    name
  )
}
export const pcModelDescription = (piece: PcPiece, row: PcModelRow): string => {
  const name = pcModelHeading(piece, row)
  const states = [
    row.new.count && `${number(row.new.count)} ${pcNewWord(piece, row.new.count)}`,
    row.used.count && `${number(row.used.count)} ${pcUsedWord(piece, row.used.count)}`,
  ].filter(Boolean)
  const counts = `${name} en Uruguay: ${pcAdverts(row.total)} (${states.join(' y ')})`
  return pickDescription(
    row.fromUsd === null
      ? `${counts}, de tiendas, Mercado Libre y Marketplace.`
      : `${counts} desde ${computerUsd(row.fromUsd)}, de tiendas, Mercado Libre y Marketplace.`,
    `${name} a la venta en Uruguay, con el precio de cada aviso.`
  )
}

export function pcPieceFaq(piece: PcPiece): FaqItem[] {
  const items: FaqItem[] = []
  if (pcScoredRole(piece.role))
    items.push({
      id: 'rendimiento',
      question: '¿De dónde sale el número de rendimiento?',
      answer:
        piece.role === 'gpu'
          ? 'Es una estimación nuestra, de 1 a 100, según la gama y la generación de la placa. La escala está comprimida: 46 contra 40 es rendir alrededor de 30 % más. Sirve para ordenar modelos, no para saber a cuántos cuadros anda un juego. Antes de pagar mucho por una diferencia chica, buscá una prueba del juego que te importa.'
          : 'Es una estimación nuestra, de 1 a 100, según la gama, la generación y los núcleos. La escala está comprimida: 46 contra 40 es rendir alrededor de 30 % más. Pesa el trabajo con muchos núcleos, así que en juegos la diferencia puede ser menor. Los Ryzen X3D rinden en juegos más de lo que dice el número.',
    })
  if (['gpu', 'cpu', 'ram', 'storage', 'psu'].includes(piece.role))
    items.push({
      id: 'mejor',
      question: '¿Cómo deciden que hay otra mejor?',
      answer:
        'Comparamos precios de avisos publicados hoy. Otra pieza es mejor si cuesta lo mismo o menos y rinde o trae claramente más. Dejamos afuera los precios demasiado bajos y los avisos que no dicen la moneda. Si el aviso es una excepción, también te decimos cuánto se pide normalmente.',
    })
  if (piece.role === 'gpu')
    items.push({
      id: 'fuente',
      question: '¿Qué miro antes de cambiar la placa de video?',
      answer:
        'Que la fuente alcance y tenga los conectores, que la placa entre en el gabinete y que el procesador no la frene. El armador revisa la fuente y el procesador con las piezas que elijas.',
      link: { label: 'Armar una PC', to: '/armar-pc-uruguay' },
    })
  items.push({
    id: 'cuenta',
    question: '¿Qué avisos de venta se cuentan?',
    answer:
      'Las piezas sueltas de tiendas uruguayas, Mercado Libre y Facebook Marketplace vistas en los últimos días. Un aviso que no dice el modelo exacto no entra, y una PC armada tampoco.',
  })
  return items
}

export interface PcPieceTile {
  role: PcRole
  count: number
  path: string
  photo: string | null
}
/** Las ocho piezas, con cuántos avisos hay de cada una. Los gabinetes abren el directorio filtrado. */
export const pcPieceTiles = (
  counts: ReadonlyArray<{ value: string; count: number }>,
  photos: Partial<Record<PcRole, string>> = {}
): PcPieceTile[] =>
  PC_ROLES.flatMap(role => {
    const count = counts.find(row => row.value === role)?.count ?? 0
    const piece = pcPieceOfRole(role)
    const path = piece ? pcPiecePath(piece) : `${PC_PARTS_PATH}?pieza=${role}`
    return count ? [{ role, count, path, photo: photos[role] ?? null }] : []
  })
