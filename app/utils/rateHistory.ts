// Content of `/historial-tasas-prestamos-uruguay`. PURE module: no Vue or Nuxt, relative imports only.
//
// The loan pages publish today's rate. This one says what each lender charged before, how much it moved,
// and the usury caps month by month: the BCU overwrites its table, so nobody else keeps the series.

import type { ContentPageMeta } from './contentPage'
import type { FaqItem } from './faqAnswers'
import type { PageSource } from './pageSeo'

/** One reading of a lender's page. `source` opens that page, or the Internet Archive copy of it. */
export interface RateReading {
  date: string
  teaPct: number
  teaMaxPct: number | null
  source: string
}

/** The same figure read one or more times in a row. */
export interface RateStep extends RateReading {
  /** The last day it was read. */
  until: string
}

export interface LenderHistory {
  id: string
  name: string
  /** Oldest first, never empty. */
  steps: RateStep[]
}

/** The caps (%) of a BCU table: small short, large short, small long, large long. */
export interface CapMonth {
  /** The day it takes effect. */
  from: string
  /** The months it averages, as the BCU names them. */
  period: string
  /** The borrower pays the instalment: the average plus 55 %. */
  own: number[]
  /** It is withheld from the salary: plus 30 %. */
  withheld: number[]
  /** The same, in a payroll loan (Crédito de Nómina): plus 20 %. */
  payroll: number[]
  /** The BCU's document, while it is still published. */
  source: string | null
}

/** A lender's condition that moved, seen in two readings in a row (classes/loantiers/conditions.ts). */
export interface ConditionChange {
  date: string
  id: string
  name: string
  condition: string
  before: string | number | boolean
  after: string | number | boolean
  sourceUrl: string | null
}

export interface LoanHistory {
  lenders: LenderHistory[]
  caps: CapMonth[]
  /** `null`: it could not be read, which is not «nothing changed». */
  conditions: ConditionChange[] | null
}

/** Where the copies of the Internet Archive live. */
export const ARCHIVE = 'https://web.archive.org/'

const highest = ({ teaPct, teaMaxPct }: RateReading) => teaMaxPct ?? teaPct
const sameRate = (a: RateReading, b: RateReading) =>
  a.teaPct === b.teaPct && highest(a) === highest(b)
const isArchived = ({ source }: RateReading) => source.startsWith(ARCHIVE)

function collapse(steps: readonly RateStep[]): RateStep[] {
  const out: RateStep[] = []
  for (const step of steps) {
    const last = out.at(-1)
    if (last && sameRate(last, step)) last.until = step.until
    else out.push({ ...step })
  }
  return out
}

/**
 * Each different rate, with the first and the last day it was read. A figure the weekly job saw once
 * between two others is dropped: the page of a lender carries several rates and one week it may read
 * another. Those of the archive were checked by hand, so they always count.
 */
export function rateSteps(readings: readonly RateReading[]): RateStep[] {
  const sorted = [...readings].sort((a, b) => a.date.localeCompare(b.date))
  const steps = collapse(sorted.map(reading => ({ ...reading, until: reading.date })))
  return collapse(
    steps.filter(
      (step, i) => i === 0 || i === steps.length - 1 || step.until !== step.date || isArchived(step)
    )
  )
}

export interface RateChange {
  first: RateStep
  last: RateStep
  /** Percentage points between the first figure and the last one. */
  lowest: number
  highest: number
  trend: 'baja' | 'sube' | 'igual' | 'mixto'
}

const round = (n: number) => Math.round(n * 100) / 100

/** From the first dated figure to the last one; `null` with a single reading. */
export function rateChange({ steps }: Pick<LenderHistory, 'steps'>): RateChange | null {
  const [first, last] = [steps[0]!, steps.at(-1)!]
  if (first.date === last.until) return null
  const [low, high] = [round(last.teaPct - first.teaPct), round(highest(last) - highest(first))]
  const trend =
    low === 0 && high === 0
      ? 'igual'
      : low <= 0 && high <= 0
        ? 'baja'
        : low >= 0 && high >= 0
          ? 'sube'
          : 'mixto'
  return { first, last, lowest: low, highest: high, trend }
}

/** «−4», «+6,5», «0». */
export const signedPoints = (points: number): string =>
  points.toLocaleString('es-UY', { maximumFractionDigits: 2, signDisplay: 'exceptZero' })

/** The table in force on a day; the next one may already be published. */
export const capsOn = (caps: readonly CapMonth[], day: string): CapMonth | undefined =>
  caps.findLast(({ from }) => from <= day)

/** The newest table at least a year older than the given one. */
export const capsAYearBefore = (caps: readonly CapMonth[], { from }: CapMonth) =>
  capsOn(caps, `${Number(from.slice(0, 4)) - 1}${from.slice(4)}`)

const YES_NO = { true: 'Sí', false: 'No' }

/** What each condition is called, and how its values read. */
const CONDITIONS: Readonly<
  Record<
    string,
    { label: string; unit?: 'pesos' | 'months' | 'hours'; words?: Record<string, string> }
  >
> = Object.freeze({
  minIncomeUyu: { label: 'Ingreso mínimo', unit: 'pesos' },
  maxAmountUyu: { label: 'Monto máximo', unit: 'pesos' },
  maxTermMonths: { label: 'Plazo máximo', unit: 'months' },
  disbursementHours: { label: 'Cuánto tarda en dar la plata', unit: 'hours' },
  clearing: {
    label: 'Presta a quien está en el Clearing',
    words: { si: 'Sí', no: 'No', parcial: 'Con condiciones' },
  },
  onlineEndToEnd: { label: 'Se hace todo por internet', words: YES_NO },
  payrollDeductionRequired: { label: 'Exige descontarlo del sueldo', words: YES_NO },
  membershipRequired: { label: 'Hay que hacerse socio', words: YES_NO },
  earlyRepaymentFree: { label: 'Cancelar antes no tiene costo', words: YES_NO },
  originationFee: { label: 'Cobra gastos de otorgamiento', words: YES_NO },
  insuranceMandatory: { label: 'Seguro obligatorio', words: YES_NO },
})

export const conditionLabel = (condition: string): string => CONDITIONS[condition]?.label ?? ''

export function conditionValue(
  { condition }: ConditionChange,
  value: ConditionChange['after']
): string {
  const { unit, words } = CONDITIONS[condition] ?? {}
  const figure = Number(value).toLocaleString('es-UY')
  if (unit === 'pesos') return `$\u00A0${figure}`
  if (unit === 'months') return `${figure} meses`
  if (unit === 'hours') return `${figure} horas`
  return words?.[String(value)] ?? String(value)
}

/** Day every figure below was read from its source. */
export const RATE_HISTORY_VERIFIED_AT = '2026-12-25'

export const RATE_HISTORY_SOURCES: readonly PageSource[] = [
  {
    label: 'Tasas medias de interés y topes de la Ley 18.212',
    url: 'https://www.bcu.gub.uy/Servicios-Financieros-SSF/Tasas-Medias/tasas-medias-interes.pdf',
    publisher: 'Banco Central del Uruguay',
  },
  {
    label: 'Ley 18.212, tasa de interés y usura',
    url: 'https://www.impo.com.uy/bases/leyes/18212-2007',
    publisher: 'IMPO',
  },
  {
    label: 'Copias guardadas de los sitios de cada entidad',
    url: 'https://web.archive.org/',
    publisher: 'Internet Archive',
  },
]

export const RATE_HISTORY_FAQS: readonly FaqItem[] = [
  {
    id: 'desde-cuando',
    question: '¿Desde cuándo hay historial?',
    answer:
      'Desde fines de diciembre de 2026 leemos la página de cada entidad una vez por semana. Lo anterior sale de las copias que Internet Archive guardó de esas mismas páginas, algunas desde enero de 2024. Entre una copia y otra puede haber cambios que nadie guardó.',
  },
  {
    id: 'mi-prestamo',
    question: 'Si una entidad bajó su tasa, ¿baja la de mi préstamo?',
    answer:
      'No. Si firmaste a tasa fija, seguís pagando la de tu contrato. Una tasa más baja sirve para averiguar si te conviene cancelar antes y sacar otro préstamo: compará lo que te falta pagar con el costo de cancelar y la cuota nueva.',
  },
  {
    id: 'falta-una',
    question: '¿Por qué falta mi banco o financiera?',
    answer:
      'Porque no encontramos su tasa escrita en su propio sitio. Varias sólo la dicen cuando pedís el préstamo. No publicamos cifras de comparadores ni de notas de prensa.',
  },
  {
    id: 'tope',
    question: '¿El tope de usura es lo que me van a cobrar?',
    answer:
      'No. Es el máximo que permite la ley: la tasa media que calcula el Banco Central más un 55 %. Si la cuota se retiene del sueldo o de la jubilación, el máximo es menor: parte de la media de esos préstamos, que es mucho más baja, y le suma un 30 %, o un 20 % en un Crédito de Nómina. Lo que cobra cada entidad suele estar por debajo, aunque algunas financieras quedan muy cerca.',
  },
  {
    id: 'por-que-cambia',
    question: '¿Por qué cambia el tope todos los meses?',
    answer:
      'Porque sigue a la tasa media de los préstamos que se dieron en los tres meses anteriores, que el Banco Central vuelve a calcular cada mes. Si las entidades cobran más en los préstamos chicos, el tope de esos préstamos sube.',
  },
]

export const RATE_HISTORY_PAGE: ContentPageMeta = {
  path: '/historial-tasas-prestamos-uruguay',
  title: 'Historial de tasas de préstamos en Uruguay',
  description:
    'Cuánto cambió la tasa de las entidades que publican la suya, y los topes de usura del BCU desde 2020, con la página donde se leyó cada cifra.',
  h1: 'Historial de tasas de préstamos en Uruguay: cuánto cambió cada una',
  eyebrow: 'PRÉSTAMOS',
  icon: 'mdi-chart-timeline-variant',
  lead: 'Qué tasa publicaba cada entidad, cuál publica hoy y cuánto cambió, con un enlace a la página donde leímos cada cifra.',
  verifiedAt: RATE_HISTORY_VERIFIED_AT,
  sources: RATE_HISTORY_SOURCES,
  faqs: RATE_HISTORY_FAQS,
  related: [
    { to: '/mejores-prestamos-uruguay', label: 'Mejores préstamos en Uruguay' },
    { to: '/prestamos-uruguay', label: 'Comparar bancos, financieras y cooperativas' },
    { to: '/ley-de-usura-uruguay', label: 'Qué hacer si te cobran por encima del tope' },
    {
      to: '/guias/cancelar-prestamo-antes-de-tiempo-uruguay',
      label: 'Cancelar un préstamo antes de tiempo',
    },
    { to: '/saldar-deudas-uruguay', label: 'Cómo salir de deudas' },
  ],
}
