// app/utils/carQuestions.ts
// /autos-usados-uruguay/preguntas: las preguntas de compra que se repiten (r/AutosUy y las búsquedas
// de Google Uruguay), contestadas con los avisos vigentes del directorio.
//
// Las cifras las deja calculadas `currency-car-questions` (classes/carquestions/, una vez por día) en
// `carquestions`; acá está sólo el texto, armado con plantillas sobre esas cifras. Ninguna frase la
// escribe un modelo y ninguna cita a la persona que preguntó. Ver docs/app/PREGUNTAS_AUTOS.md.
//
// Puro (sin Vue ni I/O).
import type { CarCompareResponse } from './carCompare'
import { carCompareQueryParams, compareCars, CAR_COMPARE_PATH } from './carCompare'
import { CAR_ADVISOR_DEFAULT_KM } from './carAdvisor'
import { CARS_PATH, carsQueryParams, formatCarKm, formatCarUsd, normalizeCarsQuery } from './cars'
import type {
  PublicCarBodyType,
  PublicCarFuel,
  PublicCarListing,
  PublicCarTransmission,
} from './carsPublic'
import type { PageLink } from './contentPage'
import type { FaqItem } from './faqAnswers'
import { pageTitle } from './pageSeo'

export const CAR_QUESTIONS_PATH = `${CARS_PATH}/preguntas`
/** Los avisos que se ven en la página, de los que cumplen todo. */
export const CAR_QUESTION_LISTINGS = 12

const MAX_TITLE = 60
const MAX_DESCRIPTION = 155

export interface CarQuestionCriteria {
  model: string | null
  body: PublicCarBodyType | null
  fuel: PublicCarFuel | null
  transmission: PublicCarTransmission | null
  yearMin: number | null
  kmMax: number | null
  priceMax: number | null
}

export const EMPTY_CAR_QUESTION: Readonly<CarQuestionCriteria> = Object.freeze({
  model: null,
  body: null,
  fuel: null,
  transmission: null,
  yearMin: null,
  kmMax: null,
  priceMax: null,
})

export interface CarQuestionModelRow {
  marketSlug: string
  brand: string
  model: string
  adverts: number
  medianUsd: number
  yearFrom: number
  yearTo: number
  medianKm: number | null
}

export interface CarQuestionYearRow {
  year: number
  adverts: number
  medianUsd: number
  medianKm: number | null
}

export type CarQuestionRelaxKey =
  'priceMax' | 'yearMin' | 'kmMax' | 'transmission' | 'fuel' | 'body'

export interface CarQuestionRelaxation {
  key: CarQuestionRelaxKey
  to: number | null
  total: number
}

export interface CarQuestionSummary {
  total: number
  dealers: number
  privates: number
  medianUsd: number | null
  models: CarQuestionModelRow[]
  years: CarQuestionYearRow[]
  sellers: { name: string; adverts: number }[]
  relaxations: CarQuestionRelaxation[]
}

/** La fila de un modelo como la muestra la página: con lo que el asesor sabe de él. */
export interface CarQuestionPageModel extends CarQuestionModelRow {
  /** Si `/autos-usados-uruguay/precios/<modelo>` se indexa. */
  hasPage: boolean
  litersPer100Km: number | null
  /** Repuestos contra el modelo típico: 0,9 = 10 % más baratos. null = sin medir. */
  partsIndex: number | null
}

export interface CarQuestionSearchResponse {
  kind: 'search'
  slug: string
  criteria: CarQuestionCriteria
  /** «Suzuki Swift», cuando la pregunta es por un modelo. */
  modelName: string | null
  asks: number
  analyzedAt: string
  indexable: boolean
  summary: Omit<CarQuestionSummary, 'models'> & { models: CarQuestionPageModel[] }
  listings: PublicCarListing[]
  related: CarQuestionLink[]
}

export interface CarQuestionCompareResponse {
  kind: 'compare'
  slug: string
  asks: number
  analyzedAt: string
  indexable: boolean
  /** Lo que necesita `compareCars`: sin el buscador ni las comparaciones frecuentes. */
  comparison: Omit<CarCompareResponse, 'options' | 'popular' | 'rivals'>
  related: CarQuestionLink[]
}

export type CarQuestionResponse = CarQuestionSearchResponse | CarQuestionCompareResponse

export interface CarQuestionLink {
  slug: string
  label: string
  /** Avisos que cumplen; null en una comparación. */
  total: number | null
}

export interface CarQuestionsIndexResponse {
  analyzedAt: string | null
  searches: CarQuestionLink[]
  compares: CarQuestionLink[]
}

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/
export const carQuestionSlugValid = (value: unknown): value is string =>
  typeof value === 'string' && value.length <= 160 && SLUG.test(value)

export const carQuestionPath = (slug: string): string => `${CAR_QUESTIONS_PATH}/${slug}`

/** La pregunta a la que apunta una ruta del sitio, o null si es otra página. */
export function carQuestionSlugOf(path: string): string | null {
  const slug = path.startsWith(`${CAR_QUESTIONS_PATH}/`)
    ? path.slice(CAR_QUESTIONS_PATH.length + 1)
    : null
  return carQuestionSlugValid(slug) ? slug : null
}

const count = (value: number): string =>
  String(Math.round(value)).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
export const carQuestionAdverts = (value: number): string =>
  value === 1 ? '1 aviso' : `${count(value)} avisos`

/** «A, B y C». */
const list = (items: readonly string[]): string =>
  items.length <= 1 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} y ${items.at(-1)}`

const upperFirst = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1)

// -- Los requisitos, dichos en español ---------------------------------------------------------------

const BODY_NOUN: Partial<Record<PublicCarBodyType, string>> = {
  sedan: 'autos sedán',
  hatchback: 'autos hatchback',
  suv: 'camionetas SUV',
  pickup: 'pick-ups',
  rural: 'autos rurales',
  furgon: 'furgones',
  monovolumen: 'monovolúmenes',
}
const FEMININE = new Set<PublicCarBodyType | null>(['suv', 'pickup'])

interface Agreement {
  feminine: boolean
  singular: boolean
}
const agree = (stem: string, { feminine, singular }: Agreement): string =>
  `${stem}${feminine ? 'a' : 'o'}${singular ? '' : 's'}`

function qualities(c: CarQuestionCriteria, agreement: Agreement): string[] {
  const out: string[] = []
  if (c.fuel === 'electrico') out.push(agree('eléctric', agreement))
  if (c.fuel === 'hibrido') out.push(agree('híbrid', agreement))
  if (c.fuel === 'diesel') out.push('diésel')
  if (c.fuel === 'nafta') out.push('a nafta')
  if (c.transmission === 'automatica') out.push(agree('automátic', agreement))
  if (c.transmission === 'manual') out.push(agreement.singular ? 'manual' : 'manuales')
  return out
}

/** «autos automáticos usados» o «Suzuki Swift automático usado»: qué auto es, sin los topes. */
function noun(c: CarQuestionCriteria, modelName: string | null, used = true): string {
  const agreement = { feminine: !modelName && FEMININE.has(c.body), singular: modelName !== null }
  const head = modelName ?? (c.body ? (BODY_NOUN[c.body] ?? 'autos') : 'autos')
  return [head, ...qualities(c, agreement), ...(used ? [agree('usad', agreement)] : [])].join(' ')
}

function limits(c: CarQuestionCriteria): string[] {
  const out: string[] = []
  if (c.priceMax !== null) out.push(`hasta ${formatCarUsd(c.priceMax)}`)
  if (c.yearMin !== null) out.push(`desde ${c.yearMin}`)
  if (c.kmMax !== null) out.push(`con hasta ${formatCarKm(c.kmMax)}`)
  return out
}

/** «Autos automáticos usados hasta US$ 10.000, desde 2020». */
export function carQuestionHeading(
  c: CarQuestionCriteria,
  modelName: string | null = null
): string {
  const tail = limits(c)
  return upperFirst([noun(c, modelName), tail.join(', ')].filter(Boolean).join(' '))
}

/** El `<title>` sin marca: la variante más larga que Google muestra entera. */
export function carQuestionTitle(c: CarQuestionCriteria, modelName: string | null = null): string {
  const heading = carQuestionHeading(c, modelName)
  const bare = upperFirst(noun(c, modelName, false))
  const short = [
    c.yearMin !== null ? `${c.yearMin}+` : '',
    c.priceMax !== null ? `hasta ${formatCarUsd(c.priceMax)}` : '',
    c.kmMax !== null ? `con ${formatCarKm(c.kmMax)} o menos` : '',
  ]
  const variants = [
    `${heading} en Uruguay`,
    heading,
    upperFirst([noun(c, modelName, false), limits(c).join(', ')].filter(Boolean).join(' ')),
    // Con cuatro requisitos o más no entran todos: el H1 los dice enteros, el título los primeros.
    ...[3, 2, 1, 0].map(kept => [bare, ...short.filter(Boolean).slice(0, kept)].join(' ')),
  ]
  return variants.find(title => pageTitle(title).length <= MAX_TITLE) ?? variants.at(-1)!
}

const modelFullName = (row: Pick<CarQuestionModelRow, 'brand' | 'model'>): string =>
  `${row.brand} ${row.model}`

const fits = (texts: readonly string[]): string =>
  texts.find(text => text.length <= MAX_DESCRIPTION) ?? texts.at(-1)!

export function carQuestionDescription(page: CarQuestionSearchResponse): string {
  const { summary } = page
  if (!summary.total)
    return `Hoy no hay avisos que cumplan todo. Qué requisito aflojar y cuántos autos usados aparecen con cada cambio.`
  const head = `${carQuestionAdverts(summary.total)} en Uruguay que cumplen todo`
  const middle =
    summary.medianUsd === null ? '' : `, precio del medio ${formatCarUsd(summary.medianUsd)}`
  const tails = [3, 2, 1]
    .filter(n => summary.models.length >= n)
    .map(
      n =>
        `${head}${middle}. Los que más hay: ${list(summary.models.slice(0, n).map(modelFullName))}.`
    )
  return fits([
    ...tails.map(text => `${text} Con dónde verlos.`),
    ...tails,
    `${head}${middle}. Modelos, años, kilómetros y dónde verlos.`,
  ])
}

// -- La respuesta --------------------------------------------------------------------------------------

/** La respuesta corta: lo primero que se lee y lo que se copia para contestar. */
export function carQuestionAnswer(page: CarQuestionSearchResponse): string {
  const { summary } = page
  if (!summary.total) {
    const best = summary.relaxations[0]
    return best
      ? `Hoy no hay ningún aviso que cumpla todo. ${carQuestionRelaxLabel(best, page.criteria)} aparecen ${count(best.total)}.`
      : 'Hoy no hay ningún aviso que cumpla todo.'
  }
  const parts = [
    `Hoy hay ${carQuestionAdverts(summary.total)} que ${summary.total === 1 ? 'cumple' : 'cumplen'} todo${summary.medianUsd === null ? '' : `, con un precio del medio de ${formatCarUsd(summary.medianUsd)}`}.`,
  ]
  const top = summary.models.slice(0, 3)
  if (top.length)
    parts.push(
      `Los modelos con más oferta son ${list(top.map(row => `${modelFullName(row)} (${carQuestionAdverts(row.adverts)}, ${formatCarUsd(row.medianUsd)})`))}.`
    )
  const newest = summary.years[0]
  if (newest)
    parts.push(
      `El año más nuevo con más de un aviso es ${newest.year}, a ${formatCarUsd(newest.medianUsd)}.`
    )
  return parts.join(' ')
}

const ANY: Record<'transmission' | 'fuel' | 'body', string> = {
  transmission: 'Si aceptás cualquier caja',
  fuel: 'Si aceptás cualquier combustible',
  body: 'Si aceptás cualquier carrocería',
}

/** «Si subís el tope a US$ 12.000», «Si aceptás desde 2017». */
export function carQuestionRelaxLabel(
  option: Pick<CarQuestionRelaxation, 'key' | 'to'>,
  c: Pick<CarQuestionCriteria, 'transmission'>
): string {
  if (option.key === 'priceMax') return `Si subís el tope a ${formatCarUsd(option.to!)}`
  if (option.key === 'yearMin') return `Si aceptás desde ${option.to}`
  if (option.key === 'kmMax') return `Si aceptás hasta ${formatCarKm(option.to)}`
  if (option.key === 'transmission')
    return c.transmission === 'automatica' ? 'Si aceptás también caja manual' : ANY.transmission
  return ANY[option.key]
}

export const relaxedCriteria = (
  c: CarQuestionCriteria,
  option: Pick<CarQuestionRelaxation, 'key' | 'to'>
): CarQuestionCriteria => ({ ...c, [option.key]: option.to })

/** El directorio con los mismos cortes, sin los avisos que declaran deuda, choque o papeles. */
export const carQuestionDirectoryQuery = (c: CarQuestionCriteria): Record<string, string> =>
  carsQueryParams(normalizeCarsQuery({ ...c, noRisk: '1' }))

/** Los chips que viajan al asistente. */
export const carQuestionFilters = (c: CarQuestionCriteria, modelName: string | null): string[] => [
  noun(c, modelName, false),
  ...limits(c),
]

/** «12 % más baratos», «típicos», «20 % más caros»: los mismos cortes que el asesor de compra. */
export function carQuestionParts(index: number | null): string | null {
  if (index === null) return null
  const gap = Math.round(Math.abs(index - 1) * 100)
  if (index <= 0.9) return `${gap} % más baratos`
  if (index >= 1.15) return `${gap} % más caros`
  return 'Típicos'
}

export function carQuestionFaq(page: CarQuestionSearchResponse): FaqItem[] {
  const { summary, criteria, modelName } = page
  if (!summary.total) return []
  // Con los topes: el precio del medio de los que cumplen no es el de todos los automáticos.
  const subject = [noun(criteria, modelName), limits(criteria).join(', ')].filter(Boolean).join(' ')
  const out: FaqItem[] = []
  if (summary.medianUsd !== null) {
    const cheap = [...summary.models].sort((a, b) => a.medianUsd - b.medianUsd)[0]
    out.push({
      id: 'cuanto-sale',
      question: modelName
        ? `¿Cuánto sale un ${subject}?`
        : `¿Cuánto salen ${FEMININE.has(criteria.body) ? 'las' : 'los'} ${subject}?`,
      answer: `El precio del medio de los ${carQuestionAdverts(summary.total)} es ${formatCarUsd(summary.medianUsd)}: la mitad pide menos y la otra mitad, más.${cheap ? ` Entre los modelos con varios avisos, el de precio del medio más bajo es ${modelFullName(cheap)}, a ${formatCarUsd(cheap.medianUsd)}.` : ''} Es lo que piden, no el precio de cierre.`,
    })
  }
  out.push({
    id: 'donde-comprar',
    question: '¿Dónde hay más: en automotoras o de dueños?',
    answer: `${carQuestionAdverts(summary.dealers)} son de automotoras y ${count(summary.privates)} de particulares.${summary.sellers.length ? ` Las automotoras con más avisos que cumplen son ${list(summary.sellers.slice(0, 4).map(seller => `${seller.name} (${seller.adverts})`))}.` : ''}`,
  })
  return out
}

/**
 * Avisos repartidos entre modelos: doce Onix no muestran qué hay para elegir. Van primero los modelos
 * de `lead` (los de más oferta); sin eso encabeza lo más barato, que suele ser una rareza.
 */
export function spreadByModel<T extends { marketSlug: string }>(
  rows: readonly T[],
  max: number,
  lead: readonly string[] = []
): T[] {
  const queues = new Map<string, T[]>(lead.map(slug => [slug, []]))
  for (const row of rows) queues.set(row.marketSlug, [...(queues.get(row.marketSlug) ?? []), row])
  const out: T[] = []
  while (out.length < Math.min(max, rows.length))
    for (const queue of queues.values()) {
      const next = queue.shift()
      if (next && out.length < max) out.push(next)
    }
  return out
}

// -- Las comparaciones ----------------------------------------------------------------------------------

export const carQuestionCompareNames = (
  columns: readonly { brand: string; model: string }[]
): string[] => columns.map(modelFullName)

/** «Chevrolet Onix o Hyundai HB20». */
const either = (names: readonly string[]): string =>
  names.length <= 1 ? (names[0] ?? '') : `${names.slice(0, -1).join(', ')} o ${names.at(-1)}`

export const carCompareQuestionHeading = (names: readonly string[]): string =>
  `¿${either(names)}? Cuál conviene usado`

export function carCompareQuestionTitle(
  columns: readonly { brand: string; model: string }[]
): string {
  const full = either(carQuestionCompareNames(columns))
  const short = either(columns.map(column => column.model))
  const variants = [
    `${full}: cuál conviene usado`,
    `${full}: cuál conviene`,
    `${short}: cuál conviene usado`,
    short,
  ]
  return variants.find(title => pageTitle(title).length <= MAX_TITLE) ?? short
}

export const carCompareQuestionDescription = (names: readonly string[]): string =>
  fits([
    `${either(names)}, usados en Uruguay: precio por año, consumo, patente, repuestos y cuánto pierde cada uno, con los avisos de hoy.`,
    `${either(names)}: precio por año, consumo y repuestos con los avisos de hoy.`,
  ])

/** Los modelos en el año que tienen en común, con los kilómetros de siempre: el comparador sin tocar. */
export const carQuestionCompareResult = (comparison: CarQuestionCompareResponse['comparison']) =>
  compareCars(comparison, {
    picks: [],
    year: null,
    budget: null,
    kmYear: CAR_ADVISOR_DEFAULT_KM,
  })

const lowerFirst = (text: string): string => text.charAt(0).toLowerCase() + text.slice(1)

/** Cuánto se pide por cada uno al mismo año y en qué gana: lo primero que se lee. */
export function carCompareQuestionAnswer(
  comparison: CarQuestionCompareResponse['comparison']
): string {
  const result = carQuestionCompareResult(comparison)
  const prices = result.points.flatMap((point, i) =>
    point.row ? [`${formatCarUsd(point.row.median)} por un ${result.names[i]}`] : []
  )
  const wins = result.verdicts.flatMap(({ wins: own }, i) =>
    own.length
      ? [
          `A favor del ${result.names[i]}: ${list(own.slice(0, 3).map(win => lowerFirst(win.title)))}.`,
        ]
      : []
  )
  return [
    ...(prices.length === result.names.length
      ? [`Al mismo año, ${result.year}, se piden ${list(prices)}.`]
      : []),
    ...(wins.length ? wins : ['Quedan parejos en precio, costos y repuestos.']),
  ].join(' ')
}

export const carCompareQuestionLink = (slugs: readonly string[]) => ({
  path: CAR_COMPARE_PATH,
  query: carCompareQueryParams({
    picks: slugs.map(slug => ({ slug, fuel: null, transmission: null })),
    year: null,
    budget: null,
    kmYear: CAR_ADVISOR_DEFAULT_KM,
  }),
})

// -- La respuesta para pegar en el hilo -------------------------------------------------------------------

/** Lo que copia «Copiar respuesta» en /oportunidades-reddit: la respuesta corta y de dónde sale. */
export function carQuestionReply(page: CarQuestionResponse, url: string): string {
  if (page.kind === 'compare') {
    return `${carCompareQuestionAnswer(page.comparison)}\n\nLas cuentas, lado a lado: ${url}`
  }
  const lines = page.summary.models
    .slice(0, 5)
    .map(
      row =>
        `* ${modelFullName(row)}: ${carQuestionAdverts(row.adverts)}, del ${row.yearFrom} al ${row.yearTo}, precio del medio ${formatCarUsd(row.medianUsd)}`
    )
  const best = page.summary.relaxations[0]
  return [
    carQuestionAnswer(page),
    ...(lines.length ? [lines.join('\n')] : []),
    ...(best && page.summary.total
      ? [`${carQuestionRelaxLabel(best, page.criteria)} pasás a ${carQuestionAdverts(best.total)}.`]
      : []),
    `Los avisos, uno por uno: ${url}`,
  ].join('\n\n')
}

// -- La portada y los enlaces fijos ----------------------------------------------------------------------

export const CAR_QUESTIONS_HUB = {
  h1: '¿Qué auto usado compro? Preguntas y respuestas',
  title: 'Qué auto usado comprar: preguntas',
  description:
    'Automático por menos de US$ 10.000, híbrido, eléctrico, uno u otro modelo: las preguntas de quien compra un usado en Uruguay, con los avisos de hoy.',
} as const

export const CAR_QUESTIONS_HUB_NEXT: readonly PageLink[] = [
  { to: '/que-auto-comprar-uruguay', label: 'Qué auto comprar según tu uso' },
  { to: '/comparar-autos-usados-uruguay', label: 'Comparar dos o tres modelos' },
  { to: CARS_PATH, label: 'Todos los autos usados' },
  { to: '/mercado-de-autos-usados-uruguay', label: 'Informe del mercado de usados' },
]

export const CAR_QUESTION_NEXT: readonly PageLink[] = [
  { to: '/comprar-auto-con-deuda-uruguay', label: 'Auto usado con deuda: qué se hereda' },
  { to: '/guias/titulo-del-auto-uruguay', label: 'Título o libreta: qué hace falta' },
  { to: '/cuanto-sale-transferir-un-auto-uruguay', label: 'Cuánto sale la transferencia' },
  {
    to: '/cuanto-vale-mi-auto-uruguay',
    label: 'Cuánto vale tu auto, si lo entregás en parte de pago',
  },
]
