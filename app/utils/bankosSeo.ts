// El SEO de las páginas de MARCA y de LOCAL de /descuentos-con-tarjeta-uruguay: título,
// descripción, imagen para compartir, qué local se indexa y los grafos JSON-LD.
//
// POR QUÉ ESTÁ ACÁ Y NO EN LAS PÁGINAS. Tres consumidores tienen que decir lo mismo:
//   * la página de un local decide su `robots`,
//   * el sitemap decide qué locales manda a Google (server/utils/bankosLocationIndex.ts),
//   * la página de la marca lista en su JSON-LD los locales indexables.
// Si cada uno tuviera su propia regla, el sitemap terminaría mandando URLs que dicen `noindex` (o al
// revés), que es exactamente lo que Search Console reporta como «Enviada, marcada como noindex».
// Una sola función, `locationPageIndexable`, y los tres la importan.
//
// QUÉ LOCAL SE INDEXA. ~4.900 locales: la mayoría serían una copia de la página de su marca con
// otra coordenada. Se indexa sólo el que tiene contenido propio de verdad:
//   1. su marca tiene ficha aceptada (job currency-bankos-brands, `status: ok`, con resumen): la
//      página dice QUÉ es el comercio, con fuente, no sólo un nombre;
//   2. tiene dirección: la que publica el comercio en su sitio (sólo si la marca tiene UN local: en
//      una cadena es la de la casa central) o la que Google ubica en el punto del catálogo.
// Sin las dos, `noindex, follow`: la página sigue sirviendo a quien llega desde el mapa.
//
// LO QUE NO SE PUBLICA COMO DATO ESTRUCTURADO, Y POR QUÉ:
//   * `aggregateRating`: el catálogo trae una calificación promedio por marca y por local, pero no
//     cuántas opiniones la forman ni de dónde salen. Google exige `ratingCount` o `reviewCount` y
//     que las opiniones sean propias o atribuibles; una nota sin conteo es justo lo que la política
//     de reseñas marca como inválido. Se muestra en la página, no se declara.
//   * `Offer`/`makesOffer`: el emisor publica una FRASE («hasta 30% Off»), sin precio ni vigencia.
//   * `streetAddress` de una dirección APROXIMADA: es la calle que Google ubica cerca del punto, no
//     la del local. Declararla sería precisión falsa; va `geo` + localidad/departamento/país, y la
//     página dice en el texto visible que la dirección es aproximada.
//
// PURE (sin Vue, sin I/O): lo testea tests/unit/bankosSeo.test.ts.

import { BANKOS_ACTUAL_BANK_IDS } from './bankos'
import { bankosBrandPath, bankosLocationPath, issuerRows, shortAddress } from './bankosBrandDetail'
import type { BrandIssuerOffer } from './bankosBrandDetail'

export const BANKOS_SITE_URL = 'https://cambio-uruguay.com'
export const BANKOS_HUB_URL = `${BANKOS_SITE_URL}/descuentos-con-tarjeta-uruguay`

/** Lo que agrega el titleTemplate de app.vue: entra en la cuenta de los 60. */
const TITLE_SUFFIX = ' | Cambio Uruguay'
const TITLE_MAX = 60
/** El corte de `seoDescriptionBudget.test.ts`. */
export const BANKOS_DESCRIPTION_MAX = 155
/** Un texto de beneficio más largo que esto no entra en un título sin cortarse. */
const SHORT_BENEFIT_MAX = 24

export const bankosBrandUrl = (slug: string): string => `${BANKOS_SITE_URL}${bankosBrandPath(slug)}`
export const bankosLocationUrl = (id: string): string =>
  `${BANKOS_SITE_URL}${bankosLocationPath(id)}`

const fitsTitle = (t: string) => (t + TITLE_SUFFIX).length <= TITLE_MAX

function pick(candidates: ReadonlyArray<string | null | undefined>, fallback: string): string {
  return candidates.find((c): c is string => !!c && fitsTitle(c)) ?? fallback
}

/** "Itaú", "Itaú y OCA", "Itaú, OCA y BBVA". */
export function joinNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} y ${names[names.length - 1]}`
}

// ── Tipo de comercio ────────────────────────────────────────────────────

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/**
 * Rubro del catálogo → subtipo de schema.org de LocalBusiness. Las claves son los rubros de
 * utils/bankosPages.ts (BANKOS_CATEGORY_PAGES) sin tildes; lo que no está mapeado queda
 * `LocalBusiness`, que es verdad para todo el catálogo (son comercios con local).
 */
const SCHEMA_TYPE_BY_CATEGORY: Readonly<Record<string, string>> = Object.freeze({
  restaurantes: 'Restaurant',
  mercados: 'GroceryStore',
  supermercados: 'GroceryStore',
  farmacias: 'Pharmacy',
  vehiculos: 'AutomotiveBusiness',
  moda: 'ClothingStore',
  hogar: 'HomeGoodsStore',
  cafeterias: 'CafeOrCoffeeShop',
  opticas: 'Optician',
  deporte: 'SportingGoodsStore',
  deportes: 'SportingGoodsStore',
  'librerias y papelerias': 'BookStore',
  librerias: 'BookStore',
  heladerias: 'IceCreamShop',
  mascotas: 'PetStore',
  tecnologia: 'ElectronicsStore',
  cines: 'MovieTheater',
  jugueterias: 'ToyStore',
  viajes: 'TravelAgency',
  turismo: 'TravelAgency',
})

/** El primer rubro de la marca que tiene subtipo; si ninguno, `LocalBusiness`. */
export function bankosSchemaType(categories: readonly string[]): string {
  for (const category of categories) {
    const type = SCHEMA_TYPE_BY_CATEGORY[fold(category)]
    if (type) return type
  }
  return 'LocalBusiness'
}

// ── Dirección ───────────────────────────────────────────────────────────

export interface LocationAddress {
  /** La dirección como se muestra ("Av. Italia 2970, Montevideo"). */
  text: string
  /** true = la calcula Google desde el punto del catálogo; false = la publica el comercio. */
  approximate: boolean
}

/**
 * ¿La dirección aproximada nombra una calle? Para algunos puntos Google devuelve sólo la ciudad
 * («Salto», «Ciudad de la Costa, Canelones»): 2 de los 48 locales de Farmacia San Roque el
 * 21/12/2026. Calle = un número (puerta, kilómetro, «18 de Julio») o una palabra de vía.
 */
export function approximateHasStreet(text: string | null | undefined): boolean {
  const value = String(text ?? '')
  return (
    /\d/.test(value) ||
    /(?:^|[\s,])(?:av|avda|avenida|calle|ruta|camino|rambla|bulevar|blvr|bvar|pasaje)\b/i.test(
      value
    )
  )
}

/**
 * La dirección de un local. La que publica el comercio en su sitio sólo vale para una marca de UN
 * local (en una cadena es la de la casa central); si no, la aproximada desde el punto. Null si no
 * hay ninguna. Misma regla en la página, en la ruta del local y en el sitemap.
 */
export function resolveLocationAddress(input: {
  brandLocations: number
  brandAddress?: string | null
  geocodedAddress?: string | null
}): LocationAddress | null {
  const own = String(input.brandAddress ?? '').trim()
  if (input.brandLocations === 1 && own) return { text: own, approximate: false }
  const geo = String(input.geocodedAddress ?? '').trim()
  return geo ? { text: geo, approximate: true } : null
}

/**
 * ¿La página de este local se indexa? Marca con ficha aceptada (resumen) Y dirección. Es LA regla:
 * la usan el `robots` de la página y el sitemap, así que nunca se contradicen.
 */
export function locationPageIndexable(input: {
  brandSummary?: string | null
  address: LocationAddress | null
  /** De dónde sale el local. Ausente = Bankos. */
  source?: 'kingui' | null
}): boolean {
  // Los locales que aporta la segunda fuente (Tengui) todavía no suman páginas indexables: el
  // sitemap sale de Bankos solo (docs/app/DESCUENTOS_FUENTES.md, «Páginas»).
  if (input.source === 'kingui') return false
  return !!String(input.brandSummary ?? '').trim() && !!input.address?.text.trim()
}

const UY_DEPARTMENTS = [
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
]
const DEPARTMENT_BY_FOLD = new Map(UY_DEPARTMENTS.map(d => [fold(d), d]))

export interface AddressParts {
  /** Calle y número: el primer tramo, sólo si hay algo después que diga dónde. */
  street: string | null
  locality: string | null
  region: string | null
}

/**
 * "Agr. Francisco Ros 2721, Montevideo" → calle, localidad, departamento. Formato de
 * `shortAddress` (sin país ni código postal). Un solo tramo es una localidad, no una calle.
 */
export function addressParts(text: string | null | undefined): AddressParts {
  const short = shortAddress(text) ?? ''
  const parts = short
    .split(',')
    .map(p => p.trim())
    .filter(Boolean)
  if (!parts.length) return { street: null, locality: null, region: null }
  const regionIndex = parts.findLastIndex(p => DEPARTMENT_BY_FOLD.has(fold(p)))
  const region = regionIndex >= 0 ? DEPARTMENT_BY_FOLD.get(fold(parts[regionIndex]!))! : null
  if (parts.length === 1) return { street: null, locality: parts[0]!, region }
  const street = parts[0]!
  const locality = parts.slice(1).find((_, i) => i + 1 !== regionIndex) ?? region
  return { street, locality, region }
}

/** "Av. Italia 2970" → "Av. Italia": la calle sin el número (el aproximado puede no ser el real). */
export function streetName(street: string | null | undefined): string | null {
  const s = String(street ?? '')
    .replace(/\s+(?:N[°º]\s*)?\d+[a-z]?(?:\s*bis)?$/i, '')
    .trim()
  return s || null
}

// ── Imagen para compartir ───────────────────────────────────────────────

/**
 * La primera foto del sitio del comercio que una vista previa puede mostrar: https y con extensión
 * de imagen de mapa de bits (un SVG o una URL sin extensión puede ser un logo vectorial o una
 * página HTML, y WhatsApp/X no los dibujan). Null: queda la tarjeta generada del sitio.
 */
export function bankosShareImage(
  images: ReadonlyArray<{ url: string }> | null | undefined
): string | null {
  for (const image of images ?? []) {
    try {
      const url = new URL(image.url)
      if (url.protocol !== 'https:') continue
      if (/\.(?:jpe?g|png|webp)$/i.test(url.pathname)) return image.url
    } catch {
      /* URL rota: la siguiente */
    }
  }
  return null
}

// ── Título y descripción de la MARCA ────────────────────────────────────

export interface BrandSeoInput {
  name: string
  categories: readonly string[]
  locations: number
  offers: readonly BrandIssuerOffer[]
}

/**
 * El beneficio que más promete entre los que entran en un título, tal cual lo escribe el emisor
 * (orden de `issuerRows`: la cifra más alta primero). Uno largo («Con Farmacard: 10% todos los días
 * y 25% en…») no se recorta: se salta, porque cortarlo cambiaría lo que dice.
 */
function bestShortBenefit(offers: readonly BrandIssuerOffer[]) {
  for (const row of issuerRows(offers)) {
    const text = row.text.replace(/\s+/g, ' ').replace(/[.;:,]+$/, '')
    // Con una cifra (un "%" o un "2x1"): "Cuotas sin recargo" no dice cuánto y no gana el clic.
    if (text.length <= SHORT_BENEFIT_MAX && /\d/.test(text)) {
      return { text, bankName: row.bankName }
    }
  }
  return null
}

const issuerNames = (offers: readonly BrandIssuerOffer[]) => [
  ...new Set(offers.map(o => o.bankName)),
]

/**
 * "Farmashop: 20% de descuento con Itaú" o "Descuentos en Farmashop: 4 bancos". De la más rica a la más corta; gana la
 * primera que entra en 60 con " | Cambio Uruguay". El texto del beneficio va TAL CUAL lo publica el
 * emisor y sólo si es corto: el porcentaje nunca se reescribe (utils/bankosBrandDetail.ts).
 */
export function brandPageTitle(input: BrandSeoInput): string {
  const { name } = input
  const banks = issuerNames(input.offers)
  const n = banks.length
  const best = bestShortBenefit(input.offers)
  const more = n > 1 ? ` y ${n - 1} más` : ''
  // «3 bancos» contaba a Mercado Pago, ANDA, OCA, Prex y Club El País, que no son bancos.
  const allBanks = input.offers.every(o => BANKOS_ACTUAL_BANK_IDS.has(o.bankId))
  const issuers = allBanks ? 'bancos' : 'tarjetas'
  return pick(
    [
      best && `Descuentos en ${name}: ${best.text} con ${best.bankName}${more}`,
      best && `${name}: ${best.text} con ${best.bankName}${more}`,
      best && `${name}: ${best.text} con ${best.bankName}`,
      n > 1 ? `Descuentos en ${name}: ${n} ${issuers} con beneficio` : null,
      n > 1 ? `Descuentos en ${name}: ${n} ${issuers}` : null,
      n === 1 ? `Descuentos en ${name} con ${banks[0]}` : null,
      `Descuentos en ${name} con tarjeta`,
      `${name}: descuentos con tarjeta`,
    ],
    // Un nombre de más de 26 letras no entra con nada alrededor: queda el nombre solo (lo que
    // Google muestra igual) en vez de un título que el SERP cortaría a la mitad de la marca.
    fitsTitle(`Descuentos en ${name}`) ? `Descuentos en ${name}` : name
  )
}

/**
 * Agrega oraciones en orden mientras entren; la primera va siempre. Un arreglo es una oración con
 * alternativas: entra la primera que cabe, y ninguna más.
 */
function fill(
  first: string,
  rest: ReadonlyArray<string | null | ReadonlyArray<string | null>>,
  max: number
): string {
  let out = first
  for (const item of rest) {
    const options = Array.isArray(item) ? item : [item]
    const next = options.find(s => !!s && `${out} ${s}`.length <= max)
    if (next) out = `${out} ${next}`
  }
  return out
}

/** "Itaú, OCA y BBVA" o, si no entra, "Itaú, OCA y 4 más". */
function issuerList(banks: readonly string[], room: number): string {
  const full = joinNames(banks)
  if (full.length <= room || banks.length <= 2) return full
  for (let k = banks.length - 1; k >= 1; k--) {
    const text = `${banks.slice(0, k).join(', ')} y ${banks.length - k} más`
    if (text.length <= room) return text
  }
  return `${banks[0]} y ${banks.length - 1} más`
}

/** La descripción de la marca, armada con datos reales y dentro de los 155. */
export function brandPageDescription(input: BrandSeoInput): string {
  const { name } = input
  const banks = issuerNames(input.offers)
  const rubro = input.categories[0] ? ` (${input.categories[0].toLowerCase()})` : ''
  const head = `Descuentos con tarjeta en ${name}${rubro}: `
  const room = BANKOS_DESCRIPTION_MAX - head.length - 1
  let first = `${head}${issuerList(banks, room)}.`
  if (first.length > BANKOS_DESCRIPTION_MAX) first = `Descuentos con tarjeta en ${name}.`
  const best = bestShortBenefit(input.offers)
  const debit = input.offers.some(o => o.debit)
  return fill(
    first,
    [
      best ? `${best.bankName}: ${best.text}.` : null,
      input.locations > 1
        ? [
            `Mapa de sus ${input.locations} locales, días y si aplica con débito.`,
            `Mapa de sus ${input.locations} locales.`,
          ]
        : [`Días, ${debit ? 'crédito o débito' : 'con qué tarjeta'} y cómo llegar.`],
    ],
    BANKOS_DESCRIPTION_MAX
  ).slice(0, BANKOS_DESCRIPTION_MAX)
}

// ── Título y descripción del LOCAL ──────────────────────────────────────

export interface LocationSeoInput {
  brandName: string
  offers: readonly BrandIssuerOffer[]
  address: LocationAddress | null
}

/** "Farmashop en Av. Italia 2970: descuentos con tarjeta", o lo más largo que entre. */
export function locationPageTitle(input: LocationSeoInput): string {
  const { brandName: name } = input
  const parts = addressParts(input.address?.text)
  const street = parts.street
  const bare = streetName(street)
  const place = parts.locality
  // La calle sola, sin número, se lee como un lugar: «Drogueria Paysandu en Paysandú» queda en
  // la calle Paysandú de Montevideo, no en el departamento. Las calles que se llaman como un
  // departamento (Colonia, Rivera, Soriano, Canelones…) sólo van con su número.
  const namesOtherDepartment =
    !!bare && DEPARTMENT_BY_FOLD.has(fold(bare)) && fold(bare) !== fold(parts.region ?? '')
  const other = bare && bare !== street && !namesOtherDepartment ? bare : null
  return pick(
    [
      street && `${name} en ${street}: descuentos con tarjeta`,
      street && `${name} en ${street}: descuentos`,
      other && `${name} en ${other}: descuentos`,
      street && `${name} en ${street}`,
      other && `${name} en ${other}`,
      place && `${name} en ${place}: descuentos`,
      place && `${name} en ${place}`,
      `${name}: descuentos con tarjeta en este local`,
      `${name}: descuentos con tarjeta`,
    ],
    name
  )
}

export function locationPageDescription(input: LocationSeoInput): string {
  const { brandName: name } = input
  const banks = issuerNames(input.offers)
  const where = input.address
    ? ` (${input.address.text}${input.address.approximate ? ', aprox.' : ''})`
    : ''
  let head = `Descuentos con tarjeta en ${name}${where}: `
  if (head.length > 110) head = `Descuentos con tarjeta en ${name}: `
  const room = BANKOS_DESCRIPTION_MAX - head.length - 1
  let first = `${head}${issuerList(banks, room)}.`
  if (first.length > BANKOS_DESCRIPTION_MAX) first = `Descuentos con tarjeta en ${name}.`
  return fill(
    first,
    [['Cómo llegar y otros descuentos a menos de 1 km.', 'Cómo llegar.']],
    BANKOS_DESCRIPTION_MAX
  ).slice(0, BANKOS_DESCRIPTION_MAX)
}

// ── JSON-LD ─────────────────────────────────────────────────────────────

type Json = Record<string, unknown>

interface Crumb {
  name: string
  url: string
}

export function breadcrumbList(crumbs: readonly Crumb[]): Json {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.name,
      item: c.url,
    })),
  }
}

/** Las migas comunes: Inicio › Descuentos con tarjeta › Rubro (si tiene página). */
export function bankosBaseCrumbs(rubro?: { label: string; slug: string } | null): Crumb[] {
  return [
    { name: 'Inicio', url: `${BANKOS_SITE_URL}/` },
    { name: 'Descuentos con tarjeta', url: BANKOS_HUB_URL },
    ...(rubro ? [{ name: rubro.label, url: `${BANKOS_HUB_URL}/rubro/${rubro.slug}` }] : []),
  ]
}

/** PostalAddress honesta: calle sólo si la dirección es la que publica el comercio. */
export function postalAddress(address: LocationAddress | null): Json | null {
  if (!address) return null
  const parts = addressParts(address.text)
  const out: Json = { '@type': 'PostalAddress', addressCountry: 'UY' }
  if (!address.approximate && parts.street) out.streetAddress = parts.street
  if (parts.locality) out.addressLocality = parts.locality
  if (parts.region) out.addressRegion = parts.region
  return out.streetAddress || out.addressLocality || out.addressRegion ? out : null
}

const compact = (obj: Json): Json =>
  Object.fromEntries(
    Object.entries(obj).filter(
      ([, v]) => v !== null && v !== undefined && v !== '' && !(Array.isArray(v) && !v.length)
    )
  )

export interface BrandJsonLdInput {
  slug: string
  name: string
  categories: readonly string[]
  /** La página del rubro, si existe (utils/bankosPages.ts). */
  rubro?: { label: string; slug: string } | null
  summary?: string | null
  description?: string | null
  images?: ReadonlyArray<{ url: string }>
  website?: string | null
  instagram?: string | null
  tags?: readonly string[]
  /** Sólo para una marca de UN local: su dirección y su punto. */
  single?: { address: LocationAddress | null; lat: number; lng: number } | null
  /** Los locales con página indexable, con la dirección que se muestra. */
  indexableLocations?: ReadonlyArray<{ locationId: string; address: string }>
}

/** El id del nodo del comercio: lo referencia la página de cada local (`parentOrganization`). */
export const bankosBrandEntityId = (slug: string) => `${bankosBrandUrl(slug)}#comercio`

/** El grafo de la página de una marca: migas, el comercio y (si hay) sus locales indexables. */
export function brandPageJsonLd(input: BrandJsonLdInput): Json {
  const url = bankosBrandUrl(input.slug)
  const crumbs = [...bankosBaseCrumbs(input.rubro), { name: input.name, url }]
  const business = compact({
    '@type': bankosSchemaType(input.categories),
    '@id': bankosBrandEntityId(input.slug),
    name: input.name,
    description: input.description || input.summary || null,
    url,
    mainEntityOfPage: url,
    image: (input.images ?? []).map(i => i.url).slice(0, 4),
    sameAs: [input.website, input.instagram].filter((u): u is string => !!u),
    keywords: (input.tags ?? []).length ? (input.tags ?? []).join(', ') : null,
    address: input.single ? postalAddress(input.single.address) : null,
    geo: input.single
      ? { '@type': 'GeoCoordinates', latitude: input.single.lat, longitude: input.single.lng }
      : null,
    areaServed: { '@type': 'Country', name: 'Uruguay' },
  })
  const graph: Json[] = [breadcrumbList(crumbs), business]
  const locations = (input.indexableLocations ?? []).slice(0, 100)
  if (locations.length) {
    graph.push({
      '@type': 'ItemList',
      name: `Locales de ${input.name} con descuento`,
      numberOfItems: locations.length,
      itemListElement: locations.map((l, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: `${input.name}, ${l.address}`,
        url: bankosLocationUrl(l.locationId),
      })),
    })
  }
  return { '@context': 'https://schema.org', '@graph': graph }
}

export interface LocationJsonLdInput {
  locationId: string
  brandName: string
  brandSlug: string | null
  categories: readonly string[]
  rubro?: { label: string; slug: string } | null
  summary?: string | null
  images?: ReadonlyArray<{ url: string }>
  lat: number
  lng: number
  address: LocationAddress | null
}

/** El grafo de la página de un local: migas y el local con `geo`, dirección y su marca. */
export function locationPageJsonLd(input: LocationJsonLdInput): Json {
  const url = bankosLocationUrl(input.locationId)
  const brandUrl = input.brandSlug ? bankosBrandUrl(input.brandSlug) : null
  const crumbs: Crumb[] = [
    ...bankosBaseCrumbs(input.rubro),
    ...(brandUrl ? [{ name: input.brandName, url: brandUrl }] : []),
    { name: input.address?.text || input.brandName, url },
  ]
  const type = bankosSchemaType(input.categories)
  const local = compact({
    '@type': type,
    '@id': `${url}#local`,
    name: input.brandName,
    description: input.summary || null,
    url,
    mainEntityOfPage: url,
    image: (input.images ?? []).map(i => i.url).slice(0, 4),
    geo: { '@type': 'GeoCoordinates', latitude: input.lat, longitude: input.lng },
    address: postalAddress(input.address),
    hasMap: `https://www.google.com/maps/search/?api=1&query=${input.lat},${input.lng}`,
    parentOrganization: brandUrl
      ? {
          '@type': type,
          '@id': bankosBrandEntityId(input.brandSlug!),
          name: input.brandName,
          url: brandUrl,
        }
      : null,
  })
  return { '@context': 'https://schema.org', '@graph': [breadcrumbList(crumbs), local] }
}
