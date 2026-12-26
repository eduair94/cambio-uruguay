// La página de una marca de autos usados (/autos-usados-uruguay/marcas/<marca>) y las marcas de la
// portada de modelos: qué modelos junta cada una, sus textos y qué se indexa.
//
// Módulo PURO: sin Vue ni Nuxt, para probarlo sin navegador.
import type { FaqItem } from './faqAnswers'
import { CARS_PATH, carBrandSlug, formatCarUsd } from './cars'
import { carModelAdverts, type CarModelIndexRow } from './carModelPage'
import type { PublicCarBodyType, PublicCarListing } from './carsPublic'
import { SITE_URL } from './authorEntity'
import { pickDescription, pickTitle } from './liveRateSeo'

export const carBrandPath = (slug: string): string => `${CARS_PATH}/marcas/${slug}`

/** Los que están en public/img/autos/marcas.svg; las demás marcas llevan el ícono de auto. */
export const CAR_BRAND_MARKS: ReadonlySet<string> = new Set([
  'audi',
  'bmw',
  'chevrolet',
  'citroen',
  'fiat',
  'ford',
  'honda',
  'hyundai',
  'jeep',
  'kia',
  'mazda',
  'mercedes-benz',
  'mini',
  'mitsubishi',
  'nissan',
  'peugeot',
  'ram',
  'renault',
  'subaru',
  'suzuki',
  'tesla',
  'toyota',
  'volkswagen',
  'volvo',
])

export interface CarBrandSummary {
  slug: string
  name: string
  /** Todos los avisos vigentes de la marca, también los de modelos sin página. */
  listings: number
  /** Modelos con página propia. */
  models: number
}

export interface CarBrandModels extends Omit<CarBrandSummary, 'models'> {
  models: CarModelIndexRow[]
}

/** Un modelo con tan pocos avisos que no tiene página: se nombra y abre el directorio. */
export interface CarSmallModel {
  slug: string
  name: string
  listings: number
}

export interface CarModelsIndexResponse {
  generatedAt: string | null
  /** Los que se indexan. */
  models: CarModelIndexRow[]
  brands: CarBrandSummary[]
}

export interface CarBrandResponse {
  generatedAt: string | null
  brand: CarBrandSummary
  models: CarModelIndexRow[]
  small: CarSmallModel[]
  /** Los primeros de la marca, en el orden del directorio. */
  listings: PublicCarListing[]
  /** Las demás marcas, la de más avisos primero. */
  others: CarBrandSummary[]
  indexable: boolean
}

/** Sin tildes ni mayúsculas: los avisos escriben «Byd» y «Citroen» donde Mercado Libre dice otra cosa. */
export const plainCarName = (value: string): string =>
  value
    .normalize('NFD')
    .replace(/[\u0300-\u036F]/g, '')
    .toLowerCase()
    .trim()

export interface CarModelFilter {
  search?: string | null
  bodies?: readonly PublicCarBodyType[]
}

/** Los modelos que nombran esas palabras y son de alguna de esas carrocerías. */
export function filterCarModels(
  rows: readonly CarModelIndexRow[],
  { search, bodies = [] }: CarModelFilter
): CarModelIndexRow[] {
  const words = plainCarName(search ?? '')
    .split(/\s+/)
    .filter(Boolean)
  return rows.filter(row => {
    const name = plainCarName(`${row.brand} ${row.model}`)
    return (
      words.every(word => name.includes(word)) &&
      (!bodies.length || (row.body !== null && bodies.includes(row.body)))
    )
  })
}

/**
 * Los modelos por marca, la de más avisos primero. `totals` son los avisos de cada nombre de marca en
 * todo el directorio; sin ellos se suman los de sus modelos.
 */
export function carModelBrands(
  rows: readonly CarModelIndexRow[],
  totals: ReadonlyMap<string, number> = new Map()
): CarBrandModels[] {
  const counts = new Map<string, number>()
  for (const [name, listings] of totals) {
    const key = plainCarName(name)
    counts.set(key, (counts.get(key) ?? 0) + listings)
  }
  const brands = new Map<string, CarBrandModels & { names: Set<string> }>()
  for (const row of rows) {
    const slug = carBrandSlug(row.brandSlug)
    const brand = brands.get(slug) ?? {
      slug,
      name: row.brand,
      listings: 0,
      models: [],
      names: new Set<string>(),
    }
    if (row.brandSlug === slug) brand.name = row.brand
    brand.names.add(plainCarName(row.brand))
    brand.models.push(row)
    brands.set(slug, brand)
  }
  return [...brands.values()]
    .map(({ names, ...brand }) => {
      const summed = brand.models.reduce((sum, row) => sum + row.listings, 0)
      const counted = [...names].reduce((sum, name) => sum + (counts.get(name) ?? 0), 0)
      return { ...brand, listings: Math.max(summed, counted) }
    })
    .sort((a, b) => b.listings - a.listings || a.name.localeCompare(b.name, 'es'))
}

export const carBrandSummary = ({ models, ...brand }: CarBrandModels): CarBrandSummary => ({
  ...brand,
  models: models.length,
})

/** Con un solo modelo, la página repetiría la de ese modelo; con pocos avisos, mañana está vacía. */
const INDEX_MIN_MODELS = 2
const INDEX_MIN_LISTINGS = 20
export const carBrandIndexable = (brand: Pick<CarBrandSummary, 'models' | 'listings'>): boolean =>
  brand.models >= INDEX_MIN_MODELS && brand.listings >= INDEX_MIN_LISTINGS

export const CAR_MODEL_SORTS = [
  { value: 'listings', title: 'Más avisos' },
  { value: 'price', title: 'Más baratos' },
  { value: 'name', title: 'Por nombre' },
] as const
export type CarModelSort = (typeof CAR_MODEL_SORTS)[number]['value']

/** `rows` llega de mayor a menor cantidad de avisos. */
export function sortCarModels(
  rows: readonly CarModelIndexRow[],
  sort: CarModelSort
): CarModelIndexRow[] {
  if (sort === 'name') return [...rows].sort((a, b) => a.model.localeCompare(b.model, 'es'))
  if (sort === 'price')
    return [...rows].sort((a, b) => (a.fromUsd ?? Infinity) - (b.fromUsd ?? Infinity) || 0)
  return [...rows]
}

/** Las carrocerías presentes, la de más modelos primero: una opción que no filtra nada no se ofrece. */
export function carModelBodies(rows: readonly CarModelIndexRow[]): PublicCarBodyType[] {
  const counts = new Map<PublicCarBodyType, number>()
  for (const { body } of rows) if (body) counts.set(body, (counts.get(body) ?? 0) + 1)
  const bodies = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
  return bodies.length > 1 ? bodies.map(([body]) => body) : []
}

/** El modelo con el «desde» más bajo. */
export const cheapestCarModel = (rows: readonly CarModelIndexRow[]): CarModelIndexRow | null =>
  sortCarModels(rows, 'price').find(row => row.fromUsd !== null) ?? null

const count = (value: number): string => value.toLocaleString('es-UY')

/** «chevrolet usados», «byd usados uruguay»: cuántos hay y desde cuánto. */
export function carBrandTitle(brand: CarBrandSummary, fromUsd: number | null): string {
  const from = fromUsd === null ? null : formatCarUsd(fromUsd)
  return pickTitle(
    [
      from && `${brand.name} usados: ${count(brand.listings)} desde ${from}`,
      `${brand.name} usados: modelos y precios`,
    ],
    `${brand.name} usados`
  )
}

export function carBrandDescription(
  brand: CarBrandSummary,
  models: readonly CarModelIndexRow[]
): string {
  const names = models
    .slice(0, 3)
    .map(row => row.model)
    .join(', ')
  const short = `${brand.name} usados en venta en Uruguay: todos los modelos con foto, cuántos hay y desde cuánto se piden.`
  return pickDescription(
    `${carModelAdverts(brand.listings)} de ${brand.name} usados en Uruguay: ${names} y todos los modelos con foto, cuántos hay, desde cuánto y de qué años.`,
    short
  )
}

/** Lo que pregunta quien busca la marca, contestado con lo que hay hoy. */
export function carBrandFaq(
  brand: CarBrandSummary,
  models: readonly CarModelIndexRow[]
): FaqItem[] {
  const items: FaqItem[] = []
  const cheapest = cheapestCarModel(models)
  if (cheapest)
    items.push({
      id: 'mas-barato',
      question: `¿Cuál es el ${brand.name} usado más barato?`,
      answer: `Hoy, un ${cheapest.model}: el más barato pide ${formatCarUsd(cheapest.fromUsd!)}. No contamos los avisos que declaran deuda, choque o papeles pendientes, ni los que no dicen en qué moneda está el precio.`,
    })
  const top = models.slice(0, 3)
  if (top.length > 1)
    items.push({
      id: 'mas-ofrecidos',
      question: `¿Qué modelos de ${brand.name} hay más en venta?`,
      answer: `${top.map(row => `${row.model} (${carModelAdverts(row.listings)})`).join(', ')}. Con más avisos hay más para comparar y más lugar para negociar.`,
    })
  const priced = models.filter(row => row.medianUsd !== null)
  if (priced.length > 1) {
    const [low, high] = [
      priced.reduce((a, b) => (b.medianUsd! < a.medianUsd! ? b : a)),
      priced.reduce((a, b) => (b.medianUsd! > a.medianUsd! ? b : a)),
    ]
    items.push({
      id: 'precio',
      question: `¿Cuánto sale un ${brand.name} usado en Uruguay?`,
      answer: `Depende del modelo: la mitad de los ${low.model} pide menos de ${formatCarUsd(low.medianUsd!)}, y la mitad de los ${high.model}, menos de ${formatCarUsd(high.medianUsd!)}. Son precios pedidos: el de venta se negocia.`,
    })
  }
  return items
}

/** La lista de páginas a la que lleva ésta, para los buscadores: marcas o modelos. */
export const carPagesLd = (input: {
  name: string
  path: string
  items: ReadonlyArray<{ name: string; path: string; image?: string | null }>
}): Record<string, unknown> => ({
  '@type': 'CollectionPage',
  name: input.name,
  url: `${SITE_URL}${input.path}`,
  mainEntity: {
    '@type': 'ItemList',
    numberOfItems: input.items.length,
    itemListElement: input.items.map((item, index) => ({
      '@type': 'ListItem',
      position: index + 1,
      name: item.name,
      url: `${SITE_URL}${item.path}`,
      ...(item.image ? { image: item.image } : {}),
    })),
  },
})
