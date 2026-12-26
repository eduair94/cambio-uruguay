// Lo que dicen la página de un modelo de auto usado (/autos-usados-uruguay/precios/<modelo>) y la
// portada con todos (/autos-usados-uruguay/precios): títulos, textos, preguntas y modelos parecidos.
// Las cifras llegan calculadas por el job de autos (`offer`, classes/autos/modelOffer.ts).
//
// Módulo PURO: sin Vue ni Nuxt, para probarlo sin navegador.
import type { FaqItem } from './faqAnswers'
import { CAR_MARKET_INDEX_MIN, CARS_PATH, carBrandSlug, carMarketPath, formatCarUsd } from './cars'
import { displayTrim } from './carMarketTable'
import type {
  PublicCarBodyType,
  PublicCarListing,
  PublicCarMarketRow,
  PublicCarModelOffer,
  PublicCarModelTrim,
  PublicCarModelYear,
} from './carsPublic'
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
  /** De un aviso vigente (classes/autos/modelAvailability.ts); null hasta que el job vuelva a pasar. */
  photo: string | null
  yearFrom: number | null
  yearTo: number | null
}

/** Los que tienen página en Google; con menos avisos la página existe y no se indexa. */
export const carModelsIndexed = (rows: readonly CarModelIndexRow[]): CarModelIndexRow[] =>
  rows.filter(row => row.listings >= CAR_MARKET_INDEX_MIN)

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
  const brand = carBrandSlug(current.brandSlug)
  const sameBrand = (row: CarModelIndexRow): boolean => carBrandSlug(row.brandSlug) === brand
  return {
    sameBrand: rows
      .filter(row => sameBrand(row) && row.slug !== current.slug)
      .slice(0, SAME_BRAND_MAX),
    similar:
      medianUsd === null || body === null
        ? []
        : rows
            .filter(
              row =>
                !sameBrand(row) &&
                row.body === body &&
                row.medianUsd !== null &&
                Math.abs(row.medianUsd / medianUsd - 1) <= SIMILAR_SPREAD
            )
            .slice(0, SIMILAR_MAX),
  }
}

/** Lo que dibuja una tarjeta con foto (components/cars/ModelTiles.vue): un modelo o un año. */
export interface CarTile {
  key: string
  href: string
  title: string
  photo: string | null
  /** «US$ 8.900», sin el «desde»; null si ningún precio lo sostiene. */
  from: string | null
  adverts: string
  /** «2013 a 2024»; el año suelto no lo repite. */
  years: string | null
}

export const carModelTile = (row: CarModelIndexRow, href: (path: string) => string): CarTile => ({
  key: row.slug,
  href: href(carMarketPath(row.slug)),
  title: `${row.brand} ${row.model}`,
  photo: row.photo,
  from: row.fromUsd === null ? null : formatCarUsd(row.fromUsd),
  adverts: carModelAdverts(row.listings),
  years: row.yearFrom && row.yearTo ? carModelYears(row.yearFrom, row.yearTo) : null,
})

/** «Swift 2015»: el nombre que se busca, con sus avisos y su «desde». */
export const carYearTile = (
  model: string,
  row: PublicCarModelYear,
  href: (year: number) => string
): CarTile => ({
  key: String(row.year),
  href: href(row.year),
  title: `${model} ${row.year}`,
  photo: row.photo,
  from: row.fromUsd === null ? null : formatCarUsd(row.fromUsd),
  adverts: carModelAdverts(row.n),
  years: null,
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
    'Elegí la marca y el modelo con foto: cuántos hay en venta en Uruguay, desde cuánto se piden, qué años se consiguen y todos los avisos juntos.',
} as const
