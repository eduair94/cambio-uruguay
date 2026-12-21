/**
 * La búsqueda de /descuentos-con-tarjeta-uruguay en la URL, para recargar y para compartir.
 *
 * Dos niveles, por la regla del sitio de no mandarle a Google datos de la persona en la URL de la
 * página (la leen GA4, la etiqueta de Google y cada pedido de anuncio; ver utils/rentalReference.ts):
 *
 *  - La barra de direcciones lleva sólo la búsqueda y los filtros (`q`, `categoria`, `hoy`, `nota`,
 *    `orden`, `tramo`): sobreviven a un recargar y a «Atrás». El orden por cercanía no viaja: depende de dónde
 *    está parada la persona y, abierto por otro, pediría su ubicación sin que la haya pedido.
 *  - El enlace del botón «Compartir» suma las tarjetas (`tarjetas`) y la parte del mapa que se mira
 *    (`zona`, redondeada a dos decimales: unos 1.100 m, un barrio y no una casa). Quien lo abre los
 *    lee una vez y la página los saca de la barra.
 */
import { BANKOS_BANKS, BANKOS_CARDS, bankosTierFromParam, sanitizeCardIds } from './bankos'
import type { GeoBox } from './mapFit'

/**
 * El ancla del panel «Tus tarjetas» del mapa. «Cambiar mis tarjetas» y «Elegí tus tarjetas» de la
 * ficha de una marca entran con ella y el mapa abre el panel y lo pone a la vista: sin ancla la
 * persona caía en el tope, con el panel plegado unos mil píxeles más abajo (20/12/2026).
 */
export const BANKOS_CARDS_ANCHOR = 'tus-tarjetas'

/** Los parámetros que esta página escribe o consume. `banco`/`tipo` son los enlaces de entrada. */
export const BANKOS_SHARE_QUERY_KEYS = [
  'q',
  'categoria',
  'hoy',
  'nota',
  'orden',
  'tramo',
  'tarjetas',
  'zona',
  'banco',
  'tipo',
] as const

export type BankosSort = 'distance' | 'rating' | 'name' | 'discount' | 'bayes' | 'reviews' | 'new'

/** El orden en la URL, en palabras; `rating` es el de siempre y no se escribe. */
const SORT_SLUGS: Partial<Record<BankosSort, string>> = {
  discount: 'descuento',
  bayes: 'valorados',
  reviews: 'opiniones',
  new: 'nuevos',
  name: 'nombre',
}

export interface BankosShareFilters {
  search: string
  /** El rubro tal como lo escribe la fuente; '' = todos. */
  category: string
  onlyToday: boolean
  onlyTopRated: boolean
  sort: BankosSort
  /** Sólo las marcas con un texto del emisor (`bankosTierParam`); '' = todas. */
  tier?: string
}

export interface BankosShareExtras {
  /** Las tarjetas del enlace; null = el enlace no trae tarjetas. */
  cards: string[] | null
  zone: GeoBox | null
}

function first(value: unknown): string {
  const raw = Array.isArray(value) ? value[0] : value
  // eslint-disable-next-line no-control-regex -- texto que escribió alguien: fuera los controles.
  return typeof raw === 'string' ? raw.replace(/[\u0000-\u001F<>]/g, '').trim() : ''
}

export function bankosFiltersFromQuery(query: Record<string, unknown>): BankosShareFilters {
  const sortSlug = first(query.orden).toLowerCase()
  const sort =
    (Object.entries(SORT_SLUGS).find(([, slug]) => slug === sortSlug)?.[0] as BankosSort) ??
    'rating'
  return {
    search: first(query.q).slice(0, 100),
    category: first(query.categoria).slice(0, 60),
    onlyToday: first(query.hoy) === '1',
    onlyTopRated: first(query.nota) === '4.5',
    sort,
    tier: bankosTierFromParam(first(query.tramo)) ? first(query.tramo).toLowerCase() : '',
  }
}

export function bankosFiltersToQuery(filters: BankosShareFilters): Record<string, string> {
  const search = filters.search.trim()
  const sortSlug = SORT_SLUGS[filters.sort]
  return {
    ...(search ? { q: search.slice(0, 100) } : {}),
    ...(filters.category ? { categoria: filters.category } : {}),
    ...(filters.onlyToday ? { hoy: '1' } : {}),
    ...(filters.onlyTopRated ? { nota: '4.5' } : {}),
    ...(sortSlug ? { orden: sortSlug } : {}),
    ...(filters.tier ? { tramo: filters.tier } : {}),
  }
}

const foldCategory = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .trim()

/**
 * El rubro de un enlace (`?categoria=`) contra los rubros del catálogo ya cargado: el mismo sin
 * mayúsculas ni tildes, o, si no existe (un enlace viejo, un rubro que la fuente renombró, uno
 * escrito a mano), su texto como búsqueda. Hasta el 2026-12-21 un rubro desconocido quedaba
 * esperando para siempre: la lista mostraba todo sin decir nada y «Compartir» lo seguía mandando.
 */
export function resolveCategoryParam(
  param: string,
  categories: readonly string[]
): { category: string } | { search: string } {
  const key = foldCategory(param)
  const match = categories.find(c => foldCategory(c) === key)
  return match ? { category: match } : { search: param }
}

const ALL_CARDS = 'todas'

/** Tarjetas y zona de un enlace compartido; lo que no se entiende se ignora. */
export function bankosExtrasFromQuery(query: Record<string, unknown>): BankosShareExtras {
  const rawCards = first(query.tarjetas).toLowerCase()
  const cards =
    rawCards === ALL_CARDS
      ? BANKOS_CARDS.map(c => c.id)
      : rawCards
        ? sanitizeCardIds(rawCards.split(','))
        : null
  return { cards: cards?.length ? cards : null, zone: zoneFromParam(first(query.zona)) }
}

/** «Itaú», «club el país», «Mercado-Pago» → «itau», «clubelpais», «mercadopago». */
function bankKey(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
}

/**
 * Los emisores del enlace de entrada `banco`: uno (`?banco=itau`, lo que escriben las fichas del
 * sitio) o varios separados por coma (`?banco=itau,oca`), por id o por nombre, con o sin tilde.
 * Hasta el 2026-12-21 sólo se aceptaba un id exacto: `itau,oca` o `itaú` no hacían nada y la
 * página abría sin decir por qué.
 */
export function bankosBankIdsFromParam(value: unknown): string[] {
  const out: string[] = []
  for (const part of first(value).split(',')) {
    const key = bankKey(part)
    if (!key) continue
    const bank = BANKOS_BANKS.find(b => b.id === key || bankKey(b.name) === key)
    if (bank && !out.includes(bank.id)) out.push(bank.id)
  }
  return out
}

/** `tarjetas` y `zona` para el enlace de «Compartir». */
export function bankosExtrasToQuery(extras: BankosShareExtras): Record<string, string> {
  const out: Record<string, string> = {}
  if (extras.cards?.length) {
    const ids = sanitizeCardIds(extras.cards)
    out.tarjetas = ids.length === BANKOS_CARDS.length ? ALL_CARDS : [...ids].sort().join(',')
  }
  if (extras.zone) {
    // Hacia afuera: un mapa muy cerca no se achica a una caja vacía, y lo que se veía queda adentro.
    const [south, west, north, east] = extras.zone
    const down = (v: number) => (Math.floor(v * 100) / 100).toFixed(2)
    const up = (v: number) => (Math.ceil(v * 100) / 100).toFixed(2)
    out.zona = [down(south), down(west), up(north), up(east)].join(',')
  }
  return out
}

/** «-34.92,-56.20,-34.88,-56.14» → caja sur, oeste, norte, este, sólo si es un rectángulo de Uruguay. */
function zoneFromParam(raw: string): GeoBox | null {
  const parts = raw.split(',').map(Number)
  if (parts.length !== 4 || parts.some(v => !Number.isFinite(v))) return null
  const [south, west, north, east] = parts as [number, number, number, number]
  const inUruguay = (lat: number, lng: number) =>
    lat >= -35.2 && lat <= -29.9 && lng >= -58.7 && lng <= -52.9
  if (south >= north || west >= east || !inUruguay(south, west) || !inUruguay(north, east))
    return null
  return [south, west, north, east]
}
