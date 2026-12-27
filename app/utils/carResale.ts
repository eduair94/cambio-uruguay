// Content of `/mejores-autos-para-revender-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The site had what each used model costs, but not the question somebody asks before buying to resell:
// which one keeps its price and goes fast, and how much to pay abroad for the one car a returning
// Uruguayan may bring. The figures come from `classes/autos/resale.ts`; the rules, from the sources.

import { PATENTE_2026 } from './carAdvisorFigures'
import { carModelAdverts, carModelYears } from './carModelPage'
import { formatCarUsdSpan } from './carOpportunitySummary'
import { formatCarUsd } from './cars'
import { carReportPercent } from './carsReport'
import type {
  PublicCarResaleFamily,
  PublicCarResaleModel,
  PublicCarResaleSnapshot,
  PublicCarResaleSnapshotData,
  PublicCarSaleSpeedTier,
} from './carsPublic'
import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'
import type { PhotoTile } from './photoTile'
import { calculatePatente, patenteValueFromUsd } from './patenteCalculator'
import type { SourceDiscrepancy } from './sourceDiscrepancy'

/** Day every figure below was read from its source. */
export const CAR_RESALE_VERIFIED_AT = '2026-12-26'

export const CAR_RESALE_SOURCES: readonly PageSource[] = [
  {
    label: 'Ley 18.250, artículo 76 (el auto de quien vuelve)',
    url: 'https://www.impo.com.uy/bases/leyes/18250-2008/76',
    publisher: 'IMPO',
  },
  {
    label: 'Decreto 330/008 (reglamento del retorno)',
    url: 'https://www.impo.com.uy/bases/decretos/330-2008',
    publisher: 'IMPO',
  },
  {
    label: 'Manual para el retorno: vehículos',
    url: 'https://www.gub.uy/ministerio-relaciones-exteriores/comunicacion/publicaciones/manual-para-retorno/manual-para-retorno/vehiculos',
    publisher: 'Ministerio de Relaciones Exteriores',
  },
  {
    label: 'Ingreso de automotores de uruguayos que retornan',
    url: 'https://www.gub.uy/tramites/ingreso-automotores-uruguayos-retornan-pais',
    publisher: 'gub.uy',
  },
  {
    label: 'Uruguayos que retornan',
    url: 'https://www.aduanas.gub.uy/innovaportal/v/22706/1/innova.front/uruguayos-que-retornan.html',
    publisher: 'Dirección Nacional de Aduanas',
  },
  {
    label: 'Ley 19.996, artículo 330 (autos de 50 años o más)',
    url: 'https://www.impo.com.uy/bases/leyes/19996-2021/330',
    publisher: 'IMPO',
  },
  {
    label: 'IRPF: otras transmisiones patrimoniales',
    url: 'https://www.gub.uy/direccion-general-impositiva/comunicacion/publicaciones/irpf-incrementos-patrimoniales-otras-transmisiones-patrimoniales',
    publisher: 'DGI',
  },
]

export const CAR_RESALE_FAQS: readonly FaqItem[] = [
  {
    id: 'cuanto-tiempo',
    question: '¿Cuánto hay que esperar para vender un auto traído como retornado?',
    answer:
      'Dos años desde que lo empadronás a tu nombre, según el artículo 76 de la Ley 18.250. Antes no se puede transferir.',
  },
  {
    id: 'cuantos',
    question: '¿Cuántos autos se pueden traer con ese régimen?',
    answer:
      'Uno por persona y una sola vez en la vida. En un matrimonio, cada uno puede hacer su propio trámite si los dos cumplen los requisitos.',
  },
  {
    id: 'clasico',
    question: '¿Conviene traer un clásico de más de 50 años para revenderlo?',
    answer:
      'No con la exoneración para clásicos. No se puede vender durante cinco años, y después hace falta autorización del Ministerio de Economía y pagar los impuestos que se habían exonerado.',
  },
  {
    id: 'deportivo',
    question: '¿Un deportivo pierde menos valor que un auto común?',
    answer:
      'No lo podemos medir. De cada deportivo hay pocos avisos en Uruguay, y con pocos avisos no se puede calcular cuánto baja por año. Por eso acá se publica cuánto se pide y cuántos hay, sin un porcentaje.',
  },
  {
    id: 'irpf',
    question: '¿Se paga IRPF al revender un auto?',
    answer:
      'Sí. La regla general es 12 % sobre el 20 % del precio de venta: 2,4 % de lo que cobrás, hayas ganado o no. Podés pagar 12 % sobre la ganancia real si tu compra se inscribió en el registro o si tenés la factura de un importador o una automotora. No se paga si la venta es de hasta 30.000 unidades indexadas y las del año suman menos de 90.000.',
  },
]

export const CAR_RESALE_PAGE: ContentPageMeta = {
  path: '/mejores-autos-para-revender-uruguay',
  title: 'Mejores autos para revender en Uruguay',
  description:
    'Los modelos que mejor conservan el precio en los avisos, cuánto se pide por deportivos y 4x4, y hasta cuánto pagar un auto si volvés al país.',
  h1: '¿Qué auto conviene para revender en Uruguay?',
  eyebrow: 'AUTOS USADOS',
  icon: 'mdi-car-arrow-right',
  verifiedAt: CAR_RESALE_VERIFIED_AT,
  sources: CAR_RESALE_SOURCES,
  faqs: CAR_RESALE_FAQS,
  related: [
    { to: '/autos-usados-uruguay', label: 'Todos los autos usados' },
    { to: '/mercado-de-autos-usados-uruguay', label: 'El mercado de autos usados' },
    { to: '/evolucion-precio-autos-usados-uruguay', label: 'Cómo cambian los precios' },
    { to: '/vender-mi-auto-uruguay', label: 'Vender mi auto' },
    { to: '/calculadora-de-patente-uruguay', label: 'Calculadora de patente' },
  ],
}

/** The regime as a sequence, with what each norm asks for. */
export const RETURNEE_STEPS = [
  {
    title: 'Antes de volver',
    text: 'Tenés que haber vivido más de dos años afuera, y el auto tiene que llevar al menos un año a tu nombre y en uso en ese país.',
  },
  {
    title: 'Hacé el trámite',
    text: 'Es gratis y se empieza en el consulado. Si ya estás en Uruguay, tenés 60 días desde que entraste.',
  },
  {
    title: 'Traé el auto',
    text: 'No pagás los impuestos de importación. Sí pagás el flete, el seguro y el depósito.',
  },
  {
    title: 'Empadronalo a tu nombre',
    text: 'El decreto da 30 días desde que sale de la aduana. La matrícula queda marcada como traída con este régimen.',
  },
  {
    title: 'Esperá dos años',
    text: 'Recién ahí lo podés vender o transferir.',
  },
] as const

/** The law, the ministry and the older decree count the ban in three ways. */
export const RETURNEE_BAN_DISCREPANCY: SourceDiscrepancy = {
  summary: 'Las fuentes oficiales no coinciden en cuánto hay que esperar para vender.',
  versions: [
    {
      source: 'La ley',
      says: 'dos años desde que se empadrona',
      url: 'https://www.impo.com.uy/bases/leyes/18250-2008/76',
    },
    {
      source: 'El manual de Cancillería',
      says: 'dos años desde que se importa',
      url: 'https://www.gub.uy/ministerio-relaciones-exteriores/comunicacion/publicaciones/manual-para-retorno/manual-para-retorno/vehiculos',
    },
    {
      source: 'El decreto de 2008',
      says: 'cuatro años desde que entra al país',
      url: 'https://www.impo.com.uy/bases/decretos/330-2008',
    },
  ],
  advice:
    'Seguimos la ley, que se cambió en 2021 y está por encima del decreto. Confirmá tu fecha con retorno@mrree.gub.uy antes de firmar una venta.',
  checkedOn: CAR_RESALE_VERIFIED_AT,
}

export const CAR_RESALE_YEARS = 3

/** IRPF on the sale price by the general rule: 12 % of a notional income of 20 % of the price. */
export const CAR_RESALE_IRPF = 0.12 * 0.2

export function validCarResaleSnapshot(raw: unknown): raw is PublicCarResaleSnapshot {
  const snapshot = raw as PublicCarResaleSnapshot | null
  return (
    snapshot?.version === 1 &&
    typeof snapshot.generatedAt === 'string' &&
    Array.isArray(snapshot.data?.models) &&
    snapshot.data.models.length > 0 &&
    Array.isArray(snapshot.data.families)
  )
}

/** An asking price to the hundred: «37.623» says more than a handful of adverts can. */
export const resaleHundreds = (value: number): number => Math.round(value / 100) * 100

export const resaleModelName = (model: Pick<PublicCarResaleModel, 'brand' | 'model'>): string =>
  `${model.brand} ${model.model}`

/** What the median advert of the model stops asking for in three years, in dollars. */
export const resaleLossUsd = (model: Pick<PublicCarResaleModel, 'medianUsd' | 'keep3'>): number =>
  resaleHundreds(model.medianUsd * (1 - model.keep3))

/** What someone who buys to sell later is after. */
export const RESALE_GOALS = [
  { value: 'keep', label: 'Que no pierda valor' },
  { value: 'fast', label: 'Que se venda rápido' },
  { value: 'both', label: 'Las dos cosas' },
] as const
export type ResaleGoal = (typeof RESALE_GOALS)[number]['value']

/** The most to spend; zero, any price. */
export const RESALE_BUDGETS = [
  { value: 0, title: 'Cualquier precio' },
  { value: 8_000, title: 'Hasta US$ 8.000' },
  { value: 12_000, title: 'Hasta US$ 12.000' },
  { value: 16_000, title: 'Hasta US$ 16.000' },
  { value: 25_000, title: 'Hasta US$ 25.000' },
  { value: 40_000, title: 'Hasta US$ 40.000' },
] as const

const isFast = (model: PublicCarResaleModel): boolean => model.early?.tier === 'fast'
/** A document from before `tier` counted as «both» a model that goes only a little faster. */
const hasBoth = (model: PublicCarResaleModel): boolean => model.both && isFast(model)

/** The models that meet a goal, the best first. The job already sends them by what they keep. */
export function resalePicks(
  data: Pick<PublicCarResaleSnapshotData, 'models'>,
  goal: ResaleGoal,
  budget: number
): PublicCarResaleModel[] {
  const affordable = data.models.filter(model => !budget || model.medianUsd <= budget)
  if (goal === 'keep') return affordable
  if (goal === 'both') return affordable.filter(hasBoth)
  return affordable.filter(isFast).sort((a, b) => b.early!.share - a.early!.share)
}

export interface ResaleTile extends PhotoTile {
  readonly keep: string
  readonly tier: PublicCarSaleSpeedTier | null
  readonly asked: string
}

/** A model as a card. The badge says what the chosen goal does not: that it also has the other one. */
export function resaleTile(model: PublicCarResaleModel, goal: ResaleGoal): ResaleTile {
  const badge = { keep: 'Se vende rápido', fast: 'Conserva el precio', both: '' }[goal]
  return {
    key: model.marketSlug,
    title: resaleModelName(model),
    photo: model.photo,
    alt: `${resaleModelName(model)} usado`,
    ...(hasBoth(model) && badge ? { badge } : {}),
    keep: carReportPercent(model.keep3),
    tier: model.early?.tier ?? null,
    asked: formatCarUsd(model.medianUsd),
  }
}

export interface ResaleFamilyTile extends PhotoTile {
  /** What the middle half asks for; null with too few adverts to say it. */
  readonly price: string | null
  readonly adverts: string
  readonly years: string
}

export function resaleFamilyTile(family: PublicCarResaleFamily): ResaleFamilyTile {
  const { price, years } = family
  return {
    key: family.id,
    title: family.label,
    photo: family.photo,
    price: price && formatCarUsdSpan(resaleHundreds(price.low), resaleHundreds(price.high)),
    adverts: carModelAdverts(family.adverts),
    years: years ? carModelYears(years.from, years.to) : '',
  }
}

export interface ResaleBudgetInput {
  /** What the same car asks for in Uruguay today. */
  priceUsd: number
  /** Share of that price it keeps in three years. */
  keep3: number
  /** The usual cut between the first price and the last one, 0 when it was not measured. */
  negotiationCut: number
  /** Freight, insurance and storage, as the reader was quoted. */
  bringingUsd: number
  /** What the reader wants to earn. */
  profitUsd: number
}

export interface ResaleBudget {
  saleUsd: number
  patenteUsd: number
  irpfUsd: number
  /** The most to pay abroad. Zero or less: the numbers do not close. */
  maxPurchaseUsd: number
}

const patenteUsd = (valueUsd: number): number => {
  const { result } = calculatePatente({
    kind: 'auto-usado',
    valueUyu: patenteValueFromUsd(valueUsd),
    modelYear: null,
  })
  return result ? result.annualUyu / PATENTE_2026.usdUyu : 0
}

/** Backwards from the sale: what is left to pay for the car once everything else is taken out. */
export function resaleBudget(input: ResaleBudgetInput): ResaleBudget {
  const valueAfter = (years: number) => input.priceUsd * input.keep3 ** (years / CAR_RESALE_YEARS)
  const sale = valueAfter(CAR_RESALE_YEARS) * (1 - input.negotiationCut)
  // One year abroad, two registered here.
  const patente = patenteUsd(valueAfter(1)) + patenteUsd(valueAfter(2))
  const irpf = sale * CAR_RESALE_IRPF
  return {
    saleUsd: resaleHundreds(sale),
    patenteUsd: resaleHundreds(patente),
    irpfUsd: resaleHundreds(irpf),
    maxPurchaseUsd: resaleHundreds(sale - patente - irpf - input.bringingUsd - input.profitUsd),
  }
}
