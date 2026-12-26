// Lo que dicen la página de un modelo de auto usado (/autos-usados-uruguay/precios/<modelo>) y la
// portada con todos (/autos-usados-uruguay/precios): títulos, textos, preguntas y modelos parecidos.
// Las cifras llegan calculadas por el job de autos (`offer`, classes/autos/modelOffer.ts).
//
// Módulo PURO: sin Vue ni Nuxt, para probarlo sin navegador.
import type { FaqItem } from './faqAnswers'
import { CARS_PATH, carMarketPath, formatCarUsd } from './cars'
import { displayTrim } from './carMarketTable'
import type {
  PublicCarBodyType,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarModelOffer,
  PublicCarModelTrim,
} from './carsPublic'
import type { LinkRow } from './linkRows'
import { pickDescription, pickTitle } from './liveRateSeo'

export const CAR_MODELS_PATH = `${CARS_PATH}/precios`

/** Un modelo en la portada de modelos y en los enlaces a otros modelos. */
export interface CarModelIndexRow {
  slug: string
  brand: string
  brandSlug: string
  model: string
  listings: number
  /** Null con menos de tres avisos limpios, o hasta que el job vuelva a pasar. */
  fromUsd: number | null
  medianUsd: number | null
  body: PublicCarBodyType | null
}

export interface CarModelsIndexResponse {
  generatedAt: string | null
  models: CarModelIndexRow[]
}

export interface CarModelRelated {
  /** Los demás modelos de la marca, los de más avisos primero. */
  sameBrand: CarModelIndexRow[]
  /** De otras marcas, con la misma carrocería y un precio del medio parecido. */
  similar: CarModelIndexRow[]
}

export type CarModelPickKind = 'cheapest' | 'lowest-km' | 'newest'
export interface CarModelPick {
  kind: CarModelPickKind
  car: PublicCarListing
}
export const CAR_MODEL_PICK_LABELS: Record<CarModelPickKind, string> = {
  cheapest: 'El más barato',
  'lowest-km': 'El de menos kilómetros',
  newest: 'El más nuevo',
}

/** Qué avisos destacar, sin repetir uno que ya salió con otra etiqueta. */
export function carModelPickKeys(
  offer: PublicCarModelOffer | null | undefined
): Array<{ kind: CarModelPickKind; key: string }> {
  if (!offer) return []
  const wanted: Array<{ kind: CarModelPickKind; key: string | null }> = [
    { kind: 'cheapest', key: offer.cheapestKey },
    { kind: 'lowest-km', key: offer.lowestKmKey },
    { kind: 'newest', key: offer.newestKey },
  ]
  const seen = new Set<string>()
  return wanted.filter((pick): pick is { kind: CarModelPickKind; key: string } => {
    if (!pick.key || seen.has(pick.key)) return false
    seen.add(pick.key)
    return true
  })
}

const count = (value: number): string => value.toLocaleString('es-UY')
export const carModelYears = (from: number, to: number): string =>
  from === to ? String(from) : `${from} a ${to}`
export const carModelAdverts = (total: number): string =>
  `${count(total)} ${total === 1 ? 'aviso' : 'avisos'}`

const SIMILAR_SPREAD = 0.25
const SAME_BRAND_MAX = 8
const SIMILAR_MAX = 6

/** `rows` ya viene de mayor a menor cantidad de avisos y sólo con modelos que se indexan. */
export function relatedCarModels(
  rows: readonly CarModelIndexRow[],
  current: Pick<CarModelIndexRow, 'slug' | 'brandSlug' | 'medianUsd' | 'body'>
): CarModelRelated {
  const { medianUsd, body } = current
  return {
    sameBrand: rows
      .filter(row => row.brandSlug === current.brandSlug && row.slug !== current.slug)
      .slice(0, SAME_BRAND_MAX),
    similar:
      medianUsd === null || body === null
        ? []
        : rows
            .filter(
              row =>
                row.brandSlug !== current.brandSlug &&
                row.body === body &&
                row.medianUsd !== null &&
                Math.abs(row.medianUsd / medianUsd - 1) <= SIMILAR_SPREAD
            )
            .slice(0, SIMILAR_MAX),
  }
}

export interface CarModelBrand {
  slug: string
  name: string
  listings: number
  models: CarModelIndexRow[]
}

const plain = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .trim()

/** Los modelos por marca, la de más avisos primero; `search` deja los que nombran esas palabras. */
export function carModelBrands(rows: readonly CarModelIndexRow[], search = ''): CarModelBrand[] {
  const words = plain(search).split(/\s+/).filter(Boolean)
  const brands = new Map<string, CarModelBrand>()
  for (const row of rows) {
    const name = plain(`${row.brand} ${row.model}`)
    if (!words.every(word => name.includes(word))) continue
    const brand = brands.get(row.brandSlug) ?? {
      slug: row.brandSlug,
      name: row.brand,
      listings: 0,
      models: [],
    }
    brand.listings += row.listings
    brand.models.push(row)
    brands.set(row.brandSlug, brand)
  }
  return [...brands.values()].sort(
    (a, b) => b.listings - a.listings || a.name.localeCompare(b.name, 'es')
  )
}

export const carModelLinkRow = (
  row: CarModelIndexRow,
  href: (path: string) => string
): LinkRow => ({
  to: carMarketPath(row.slug),
  href: href(carMarketPath(row.slug)),
  label: `${row.brand} ${row.model}`,
  meta: [
    carModelAdverts(row.listings),
    row.fromUsd !== null && `desde ${formatCarUsd(row.fromUsd)}`,
  ]
    .filter(Boolean)
    .join(' · '),
})

/**
 * El título contesta lo que la gente escribe («suzuki swift usados uruguay», «ford focus titanium»):
 * que hay autos en venta, cuántos y desde cuánto. Hasta el 26/12/2026 decía la mediana de un año.
 */
export function carModelTitle(
  name: string,
  total: number,
  offer: PublicCarModelOffer | null | undefined
): string {
  const from = offer ? formatCarUsd(offer.fromUsd) : null
  return pickTitle(
    [
      from && `${name} usados: ${count(total)} desde ${from}`,
      from && `${name} usados desde ${from}`,
      `${name} usados en venta`,
    ],
    `${name} usados`
  )
}

export function carModelDescription(
  name: string,
  total: number,
  offer: PublicCarModelOffer | null | undefined
): string {
  const short = `${name} usados en venta en Uruguay: avisos, precio por año y por versión, actualizados todos los días.`
  if (!offer) return short
  return pickDescription(
    `${carModelAdverts(total)} de ${name} usado en Uruguay, desde ${formatCarUsd(offer.fromUsd)}: el más barato, el de menos km, y el precio por año y por versión, al día.`,
    short
  )
}

/** Los avisos de una versión en el directorio; null si buscarla ahí traería otros. */
export const carModelTrimQuery = (
  market: { brandSlug: string; slug: string },
  trim: PublicCarModelTrim
): Record<string, string> | null =>
  trim.searchable
    ? { brand: market.brandSlug, model: market.slug, q: trim.name, sort: 'price_asc' }
    : null

/** Las preguntas de quien busca el modelo, contestadas con lo que hay hoy. */
export function carModelFaq(
  name: string,
  offer: PublicCarModelOffer | null | undefined,
  years: readonly PublicCarMarketRow[],
  cheapest: Pick<PublicCarListing, 'year' | 'priceUsd'> | null
): FaqItem[] {
  if (!offer) return []
  const items: FaqItem[] = [
    {
      id: 'precio',
      question: `¿Cuánto sale un ${name} usado en Uruguay?`,
      answer: `Hoy se piden entre ${formatCarUsd(offer.fromUsd)} y ${formatCarUsd(offer.toUsd)}, según el año, la versión y los kilómetros. La mitad de los avisos pide menos de ${formatCarUsd(offer.medianUsd)}. Son precios pedidos: el de venta se negocia.`,
    },
  ]
  if (cheapest)
    items.push({
      id: 'mas-barato',
      question: `¿Cuál es el ${name} usado más barato?`,
      answer: `Uno del ${cheapest.year} que pide ${formatCarUsd(cheapest.priceUsd)}. No contamos los avisos que declaran deuda, choque o papeles pendientes, ni los que no dicen en qué moneda está el precio.`,
    })
  const named = offer.trims.slice(0, 4)
  if (named.length > 1)
    items.push({
      id: 'versiones',
      question: `¿Qué versiones del ${name} se consiguen usadas?`,
      answer: `Las que más se repiten son ${named
        .map(trim => `${displayTrim(trim.name)} (${carModelAdverts(trim.n)})`)
        .join(
          ', '
        )}. Muchos vendedores no escriben la versión: preguntala antes de comparar precios.`,
    })
  const best = [...years].sort((a, b) => b.n - a.n || b.year - a.year)[0]
  if (best)
    items.push({
      id: 'anio',
      question: `¿De qué año hay más ${name} en venta?`,
      answer: `Del ${best.year}: ${carModelAdverts(best.n)}, con un precio del medio de ${formatCarUsd(best.median)} y ${count(best.kmMedian)} km.`,
    })
  return items
}

/** La portada de modelos: el texto de su título y de los buscadores. */
export const CAR_MODELS_INDEX = {
  title: 'Autos usados por modelo: precios y avisos',
  h1: 'Autos usados por marca y modelo',
  description:
    'Elegí la marca y el modelo: cuántos hay en venta en Uruguay, desde cuánto se piden, el precio por año y versión, y todos los avisos juntos.',
} as const
