// Los services oficiales de cada marca de autos: los talleres que cada una publica en su sitio de Uruguay.
//
// El registro (server/data/servicesOficiales.json) lo arma scripts/oneoff/services_oficiales.mjs con lo leído a mano en
// cada marca, y cada semana `currency-negocios` mira si la marca los sigue nombrando (classes/negocios/officialCheck.ts).
// Ver docs/app/SERVICES_OFICIALES.md. Puro: lo usan la API, las páginas y vitest.
import { foldSearchText } from './bankosSearch'
import type { LinkRow } from './linkRows'
import { multiFilterLabel, multiFilterList } from './multiFilter'
import type { NegocioEntry, NegociosSnapshot } from './negocios'
import BRANDS from './officialServiceBrands.json'
import { pageTitle } from './pageSeo'

export const OFFICIAL_SERVICES_PATH = '/services-oficiales-de-autos-uruguay'
/** El rubro de /negocios-uruguay donde además están todos. */
export const WORKSHOPS_RUBRO = 'talleres-mecanicos'
export const WORKSHOPS_PATH = `/negocios-uruguay/${WORKSHOPS_RUBRO}`

/** Qué hace ahí la marca: `chapa` es sólo chapa y pintura. null: no lo aclara. */
export type OfficialWork = 'mecanica' | 'chapa' | 'ambos'
export const OFFICIAL_WORKS: Readonly<Record<OfficialWork, string>> = Object.freeze({
  mecanica: 'Mecánica',
  chapa: 'Chapa y pintura',
  ambos: 'Mecánica, chapa y pintura',
})

export interface OfficialBrand {
  /** El mismo del directorio de autos. */
  slug: string
  name: string
  site: string | null
  /** Dónde se pide hora, si su sitio tiene esa página. */
  booking: string | null
  readAt: string
}
export interface OfficialPointBrand {
  brand: string
  work: OfficialWork | null
  /** La página de la marca que lo nombra. */
  url: string
  /** El archivo de datos que arma esa página, si es otro. */
  data: string | null
  /** La dirección o el nombre tal como la escribe la marca. */
  written: string
  /** Se puede volver a leer sin un navegador. */
  plain: boolean
}
export interface OfficialPoint {
  id: string
  name: string
  address: string | null
  locality: string | null
  department: string
  lat: number | null
  lng: number | null
  /** Su ficha de Google Maps. */
  placeId: string | null
  /** Los que publica la marca. */
  phones: string[]
  brands: OfficialPointBrand[]
}
export interface OfficialRegistry {
  brands: OfficialBrand[]
  points: OfficialPoint[]
}
/** La última revisión semanal de un punto en una marca. */
export interface OfficialCheck {
  /** `officialCheckId`. */
  id: string
  askedAt: string
  okAt: string | null
  misses: number
}

/** Con esta cantidad de revisiones seguidas sin nombrarlo, deja de mostrarse como oficial. */
const GONE_AFTER = 2

export const officialCheckId = (brand: string, point: string): string => `${brand}:${point}`

/** Las marcas con página, para enlazarlas sin pedir nada. */
const PAGES: ReadonlyMap<string, string> = new Map(BRANDS.map(({ slug, name }) => [slug, name]))
export const OFFICIAL_BRAND_SLUGS: readonly string[] = [...PAGES.keys()]
export const officialBrandPath = (slug: string): string => `${OFFICIAL_SERVICES_PATH}/${slug}`
/** La página de services de una marca, o la portada si no publica ninguno. */
export function officialServicesLink(slug: string | null | undefined): {
  to: string
  label: string
} {
  const name = slug ? PAGES.get(slug) : undefined
  return name
    ? { to: officialBrandPath(slug!), label: `Services oficiales de ${name}` }
    : { to: OFFICIAL_SERVICES_PATH, label: 'Services oficiales por marca' }
}

/** Lo que pregunta el backend: qué fichas de Google traer y qué direcciones volver a buscar. */
export const officialSources = ({ brands, points }: OfficialRegistry) => ({
  places: points.flatMap(point => point.placeId ?? []),
  points: points.flatMap(point =>
    point.brands
      .filter(one => one.plain)
      .map(one => ({
        id: officialCheckId(one.brand, point.id),
        brand: one.brand,
        url: one.data ?? one.url,
        written: one.written,
      }))
  ),
  /** La lectura más vieja entre las marcas con algún taller que sólo una persona puede volver a leer. */
  byHandAt:
    brands
      .filter(({ slug }) =>
        points.some(point => point.brands.some(one => one.brand === slug && !one.plain))
      )
      .map(brand => brand.readAt)
      .sort()[0] ?? null,
})

export interface OfficialSeen extends OfficialPointBrand {
  /** El último día en que la marca lo nombraba. */
  seenAt: string
}
export interface OfficialCurrentPoint extends Omit<OfficialPoint, 'brands'> {
  brands: OfficialSeen[]
}
/** Los que la marca sigue nombrando. */
export function currentOfficial(
  { brands, points }: OfficialRegistry,
  checks: readonly OfficialCheck[]
): OfficialCurrentPoint[] {
  const readAt = new Map(brands.map(brand => [brand.slug, brand.readAt]))
  const checked = new Map(checks.map(check => [check.id, check]))
  return points.flatMap(point => {
    const kept = point.brands.flatMap((one): OfficialSeen[] => {
      const check = checked.get(officialCheckId(one.brand, point.id))
      if (check && check.misses >= GONE_AFTER) return []
      const read = readAt.get(one.brand)!
      return [{ ...one, seenAt: check?.okAt && check.okAt > read ? check.okAt : read }]
    })
    return kept.length ? [{ ...point, brands: kept }] : []
  })
}

/** De qué marcas es service oficial un negocio del directorio. */
export interface NegocioOfficial {
  brand: string
  name: string
  work: OfficialWork | null
  url: string
  seenAt: string
}
const named = (registry: OfficialRegistry) =>
  new Map(registry.brands.map(({ slug, name }) => [slug, name]))

/** El rubro de talleres, con las marcas de cada uno. */
export function withOfficialServices(
  snapshot: NegociosSnapshot,
  registry: OfficialRegistry,
  checks: readonly OfficialCheck[]
): NegociosSnapshot {
  const names = named(registry)
  const byPlace = new Map(
    currentOfficial(registry, checks).map(point => [point.placeId, point.brands])
  )
  return {
    ...snapshot,
    entries: snapshot.entries.map((entry): NegocioEntry => {
      const brands = byPlace.get(entry.placeId)
      if (!brands) return entry
      const official = brands.map(({ brand, work, url, seenAt }) => ({
        brand,
        name: names.get(brand)!,
        work,
        url,
        seenAt,
      }))
      return { ...entry, official }
    }),
  }
}

// ---------------------------------------------------------------------------
// Las páginas
// ---------------------------------------------------------------------------

export interface OfficialBrandCount {
  slug: string
  name: string
  total: number
  /** Los slugs de los departamentos donde tiene alguno. */
  departments: string[]
}
export interface OfficialHub {
  brands: OfficialBrandCount[]
  /** Las que piden hora en su sitio y no dicen en qué talleres. */
  unlisted: { name: string; url: string }[]
  /** Locales: uno que atiende cinco marcas cuenta una vez. */
  total: number
  departments: { value: string; label: string; total: number }[]
  /** El día de lectura más viejo entre las marcas. */
  readAt: string
}
const spanish = new Intl.Collator('es')
export const departmentSlug = (name: string): string => foldSearchText(name).replace(/ /g, '-')

const departmentCounts = (points: readonly { department: string }[]) => {
  const totals = new Map<string, number>()
  for (const { department } of points) totals.set(department, (totals.get(department) ?? 0) + 1)
  return [...totals]
    .sort(([a], [b]) => spanish.compare(a, b))
    .map(([label, total]) => ({ value: departmentSlug(label), label, total }))
}

export function officialHub(
  registry: OfficialRegistry,
  checks: readonly OfficialCheck[]
): OfficialHub {
  const points = currentOfficial(registry, checks)
  const counted = registry.brands.map(({ slug, name }) => {
    const own = points.filter(point => point.brands.some(one => one.brand === slug))
    return {
      slug,
      name,
      total: own.length,
      departments: [...new Set(own.map(point => departmentSlug(point.department)))],
    }
  })
  const empty = new Set(counted.filter(brand => !brand.total).map(brand => brand.slug))
  return {
    brands: counted.filter(brand => brand.total).sort((a, b) => spanish.compare(a.name, b.name)),
    unlisted: registry.brands.flatMap(({ slug, name, site, booking }) =>
      empty.has(slug) && (booking ?? site) ? [{ name, url: (booking ?? site)! }] : []
    ),
    total: points.length,
    departments: departmentCounts(points),
    readAt: registry.brands.map(brand => brand.readAt).sort()[0]!,
  }
}

/** Un taller en la página de una marca. */
export interface OfficialCard {
  id: string
  name: string
  address: string | null
  locality: string | null
  department: string
  lat: number | null
  lng: number | null
  placeId: string | null
  phones: string[]
  work: OfficialWork | null
  /** La página de la marca que lo nombra. */
  url: string
  seenAt: string
  /** Las otras marcas que lo nombran. */
  also: { slug: string; name: string }[]
  /** Su ficha en el directorio de talleres, si ya está. */
  listing: {
    slug: string
    rating: number | null
    reviews: number
    photo: boolean
    closed: boolean
  } | null
}
export interface OfficialBrandView {
  brand: OfficialBrand
  cards: OfficialCard[]
  /** Las demás marcas con página. */
  others: { slug: string; name: string }[]
}
const onlyBody = (card: Pick<OfficialCard, 'work'>): number => Number(card.work === 'chapa')

/** null si esa marca no tiene página. */
export function officialBrandView(
  registry: OfficialRegistry,
  checks: readonly OfficialCheck[],
  slug: string,
  entries: readonly NegocioEntry[]
): OfficialBrandView | null {
  const brand = registry.brands.find(one => one.slug === slug)
  if (!brand) return null
  const names = named(registry)
  const listed = new Map(entries.map(entry => [entry.placeId, entry]))
  const cards = currentOfficial(registry, checks).flatMap(({ brands, ...point }) => {
    const own = brands.find(one => one.brand === slug)
    if (!own) return []
    const entry = point.placeId ? listed.get(point.placeId) : undefined
    return [
      {
        ...point,
        work: own.work,
        url: own.url,
        seenAt: own.seenAt,
        also: brands
          .filter(one => one.brand !== slug)
          .map(one => ({ slug: one.brand, name: names.get(one.brand)! })),
        listing: entry
          ? {
              slug: entry.slug,
              rating: entry.rating,
              reviews: entry.reviews,
              photo: Boolean(entry.photo),
              closed: entry.closedForNow,
            }
          : null,
      },
    ]
  })
  if (!cards.length) return null
  return {
    brand,
    // Mecánica antes que sólo chapa; en cada grupo, Montevideo primero y después por departamento.
    cards: cards.sort(
      (a, b) =>
        onlyBody(a) - onlyBody(b) ||
        Number(b.department === 'Montevideo') - Number(a.department === 'Montevideo') ||
        spanish.compare(a.department, b.department) ||
        spanish.compare(a.name, b.name)
    ),
    others: [...PAGES]
      .filter(([other]) => other !== slug)
      .map(([other, name]) => ({ slug: other, name })),
  }
}

/** Un departamento por cada uno donde la marca tiene taller, para el filtro. */
export const officialDepartments = (cards: readonly OfficialCard[]) => departmentCounts(cards)
export function filterOfficial(cards: readonly OfficialCard[], departments: string) {
  const wanted = multiFilterList(departments)
  return wanted.length
    ? cards.filter(card => wanted.includes(departmentSlug(card.department)))
    : [...cards]
}
export const officialDepartmentsLabel = (
  cards: readonly OfficialCard[],
  departments: string
): string => {
  const labels = new Map(officialDepartments(cards).map(({ value, label }) => [value, label]))
  return multiFilterLabel(departments, value => labels.get(value) ?? value)
}

/** «Pando, Canelones»; «Salto» si la ciudad se llama igual. */
export const officialPlace = ({
  locality,
  department,
}: Pick<OfficialCard, 'locality' | 'department'>): string =>
  [...new Set([locality, department])].filter(Boolean).join(', ')

/** Su ficha de Google Maps si la tiene; si no, esa dirección. null si la marca no dice la calle. */
export function officialMapsUrl(card: OfficialCard): string | null {
  const query = card.placeId
    ? `${card.name}, Uruguay`
    : card.address && `${card.address}, ${officialPlace(card)}, Uruguay`
  if (!query) return null
  return `https://www.google.com/maps/search/?${new URLSearchParams({
    api: '1',
    query,
    ...(card.placeId ? { query_place_id: card.placeId } : {}),
  })}`
}
/** «099 183 479» → «+59899183479». */
export const officialPhoneHref = (phone: string): string =>
  `tel:+598${phone.replace(/\D/g, '').replace(/^0/, '')}`

export const officialPin = (card: OfficialCard) => ({
  id: card.id,
  origin: 'services-oficiales',
  name: `${card.name}, ${officialPlace(card)}`,
  icon: 'mdi-car-wrench',
  color: '#1a5fb4',
  iconLabel: 'Service oficial',
  dept: '',
  locality: '',
  address: card.address ?? '',
  phone: '',
  hours: '',
  lat: card.lat!,
  lng: card.lng!,
  mapUrl: '',
  source: 'services-oficiales',
})

export function officialBrandTitle(name: string): string {
  const options = [
    `Service oficial ${name} en Uruguay: talleres`,
    `Service oficial ${name} en Uruguay`,
  ]
  return options.find(title => pageTitle(title).length <= 60) ?? options.at(-1)!
}
export function officialBrandDescription({ brand, cards }: OfficialBrandView): string {
  const departments = new Set(cards.map(card => card.department)).size
  const count =
    cards.length === 1
      ? `El taller que ${brand.name} publica`
      : `Los ${cards.length} talleres que ${brand.name} publica`
  const where = departments > 1 ? ` en ${departments} departamentos` : ''
  return `${count} en su sitio${where}: dirección, teléfono, cómo llegar y cuáles hacen sólo chapa y pintura.`
}
/** Los services oficiales de otras marcas, como enlaces. */
export const officialBrandRows = (brands: readonly { slug: string; name: string }[]): LinkRow[] =>
  brands.map(({ slug, name }) => ({
    to: officialBrandPath(slug),
    href: officialBrandPath(slug),
    label: name,
  }))
