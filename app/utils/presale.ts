// A home sold before it is built, as the site shows it: the estimate of classes/propertyyield/presale.ts,
// rebuilt field by field, and its words for the card, the quick view and the ficha.
import { dateLocale } from './format'
import type { PropertyCardMark } from './propertyCard'
import { rentPercent } from './propertySaleRentText'
import { propertySaleMoney } from './propertySales'

export const PRESALE_PATH = '/apartamentos-en-pozo-uruguay'

export interface PublicPresale {
  /** The month its advert gives, `2028-03`. */
  deliveryOn: string | null
  /** Paid on handover over the price, in percent; null when the advert does not say. */
  costPct: number | null
  promoted: boolean
  totalUsd: number
  /** So far from a finished one that the advert is likely wrong: it is not compared. */
  outOfScale: boolean
  /** What a finished home like it asks. `gapPct`: how much more (or less) `totalUsd` is. */
  finished: { usd: number; lowUsd: number; highUsd: number; n: number; gapPct: number } | null
  /** `decadePct`: net, a year, over the next ten, the wait without rent included. */
  rent: {
    usd: number
    lowUsd: number
    highUsd: number
    n: number
    summerMarket: boolean
    grossPct: number
    netPct: number
    decadePct: number
  } | null
}

export interface PublicPresaleSummary {
  homes: number
  adverts: number
  gapPct: number
  netPct: number | null
  m2Usd: number | null
  priceErrorPct: number | null
  zones: {
    department: string
    neighborhood: string
    homes: number
    gapPct: number
    netPct: number | null
    m2Usd: number | null
  }[]
}

export const PRESALE_PROJECTION = {
  'presale.version': 1,
  'presale.deliveryOn': 1,
  'presale.costPct': 1,
  'presale.promoted': 1,
  'presale.totalUsd': 1,
  'presale.outOfScale': 1,
  'presale.finished': 1,
  'presale.rent': 1,
} as const

const finite = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null
const amount = (value: unknown) => finite(value, 1, 1e9)
const percent = (value: unknown) => finite(value, -100, 100)

export function publicPresale(raw: unknown): PublicPresale | null {
  const row = raw as Record<string, any> | null
  const totalUsd = amount(row?.totalUsd)
  if (!row || row.version !== 1 || totalUsd === null) return null
  const range = (value: Record<string, any> | null | undefined) => {
    const [usd, lowUsd, highUsd, n] = [value?.usd, value?.lowUsd, value?.highUsd, value?.n].map(
      amount
    )
    return usd && lowUsd && highUsd && n ? { usd, lowUsd, highUsd, n } : null
  }
  const finished = range(row.finished),
    gapPct = percent(row.finished?.gapPct)
  const rent = range(row.rent),
    grossPct = percent(row.rent?.grossPct),
    netPct = percent(row.rent?.netPct),
    decadePct = percent(row.rent?.decadePct)
  return {
    deliveryOn: /^20\d\d-(?:0[1-9]|1[0-2])$/.test(String(row.deliveryOn)) ? row.deliveryOn : null,
    costPct: finite(row.costPct, 0, 10),
    promoted: row.promoted === true,
    totalUsd,
    outOfScale: row.outOfScale === true,
    finished: finished && gapPct !== null ? { ...finished, gapPct } : null,
    rent:
      rent && grossPct !== null && netPct !== null && decadePct !== null
        ? { ...rent, summerMarket: row.rent.summerMarket === true, grossPct, netPct, decadePct }
        : null,
  }
}

export function publicPresaleSummary(raw: unknown): PublicPresaleSummary | null {
  const figures = (row: Record<string, any> | null | undefined) => {
    const homes = amount(row?.homes),
      gapPct = percent(row?.gapPct)
    return homes && gapPct !== null
      ? { homes, gapPct, netPct: percent(row?.netPct), m2Usd: amount(row?.m2Usd) }
      : null
  }
  const doc = raw as Record<string, any> | null
  const all = figures(doc)
  if (!doc || !all) return null
  return {
    ...all,
    adverts: amount(doc.adverts) ?? all.homes,
    priceErrorPct: percent(doc.priceErrorPct),
    zones: (Array.isArray(doc.zones) ? doc.zones : []).slice(0, 80).flatMap(row => {
      const own = figures(row)
      return own && typeof row.neighborhood === 'string' && typeof row.department === 'string'
        ? [{ ...own, department: row.department, neighborhood: row.neighborhood }]
        : []
    }),
  }
}

/** Under this, in percent, the difference is inside what the estimate misses by. */
export const PRESALE_SAME_PCT = 15
/** From here the page says to find out why (`DEAL_POLICY.farBelowGapPct`). */
export const PRESALE_FAR_BELOW_PCT = 25

/** Whole months from today to that one; none when it has come. */
export function presaleMonths(deliveryOn: string, now = new Date()): number {
  const [year, month] = deliveryOn.split('-').map(Number) as [number, number]
  return Math.max(0, year * 12 + month - (now.getFullYear() * 12 + now.getMonth() + 1))
}

export const presaleMessages = {
  es: {
    presale: 'En pozo o en construcción',
    presaleShort: 'En pozo',
    presaleGapSort: 'En pozo: menos que una terminada',
    presaleNetSort: 'En pozo: más alquiler por lo que cuesta',
    presaleSoonSort: 'En pozo: se entrega antes',
    presaleCheaper: '{pct} menos',
    presaleDearer: '{pct} más',
    presaleSame: 'Lo mismo',
    presaleGapLabel: 'que una terminada parecida',
    presaleDelivery: 'entrega, según el aviso',
    presaleNoDelivery: 'Sin fecha',
    presaleNoGap: 'Sin comparar',
    presaleTotal: 'Con gastos de ocupación: {usd}.',
    presaleTotalUsual: 'Con 4 % de gastos de ocupación, que el aviso no dice: {usd}.',
    presaleTotalNone: 'Sin gastos de ocupación, según el aviso.',
    presaleNet: 'Alquilada dejaría {pct} neto al año.',
    presaleWait: 'Contando la espera, {pct} anual en promedio durante los primeros diez años.',
    presaleFar: 'Precio muy por debajo de las terminadas',
    presaleFarNote:
      'Averiguá el motivo: metros comunes contados como propios, otra unidad o un error en el aviso.',
  },
  en: {
    presale: 'Off-plan or under construction',
    presaleShort: 'Off-plan',
    presaleGapSort: 'Off-plan: less than a finished one',
    presaleNetSort: 'Off-plan: more rent for its cost',
    presaleSoonSort: 'Off-plan: handed over sooner',
    presaleCheaper: '{pct} less',
    presaleDearer: '{pct} more',
    presaleSame: 'The same',
    presaleGapLabel: 'than a similar finished one',
    presaleDelivery: 'handover, according to the listing',
    presaleNoDelivery: 'No date',
    presaleNoGap: 'Not compared',
    presaleTotal: 'With handover costs: {usd}.',
    presaleTotalUsual: 'With 4% of handover costs, which the listing does not state: {usd}.',
    presaleTotalNone: 'No handover costs, according to the listing.',
    presaleNet: 'Rented out it would leave {pct} net a year.',
    presaleWait: 'Including the wait, an average of {pct} per year for the first ten years.',
    presaleFar: 'Price far below finished homes',
    presaleFarNote:
      'Find out why: shared metres counted as private, another unit or a mistake in the listing.',
  },
  pt: {
    presale: 'Na planta ou em construção',
    presaleShort: 'Na planta',
    presaleGapSort: 'Na planta: menos que um pronto',
    presaleNetSort: 'Na planta: mais aluguel pelo que custa',
    presaleSoonSort: 'Na planta: entrega antes',
    presaleCheaper: '{pct} menos',
    presaleDearer: '{pct} mais',
    presaleSame: 'O mesmo',
    presaleGapLabel: 'que um pronto parecido',
    presaleDelivery: 'entrega, segundo o anúncio',
    presaleNoDelivery: 'Sem data',
    presaleNoGap: 'Sem comparar',
    presaleTotal: 'Com custos de ocupação: {usd}.',
    presaleTotalUsual: 'Com 4 % de custos de ocupação, que o anúncio não diz: {usd}.',
    presaleTotalNone: 'Sem custos de ocupação, segundo o anúncio.',
    presaleNet: 'Alugado deixaria {pct} líquido ao ano.',
    presaleWait: 'Contando a espera, em média {pct} ao ano nos primeiros dez anos.',
    presaleFar: 'Preço muito abaixo dos prontos',
    presaleFarNote:
      'Descubra o motivo: metros comuns contados como próprios, outra unidade ou um erro no anúncio.',
  },
} as const

type Translate = (key: string, values?: Record<string, unknown>) => string

export interface PresaleTexts {
  gap: string
  /** Empty when there is no figure to explain. */
  gapLabel: string
  delivery: string
  deliveryLabel: string
  total: string
  /** Empty without an estimated rent. */
  rent: string
  far: boolean
}

export const presaleMonth = (deliveryOn: string, locale: string): string =>
  new Intl.DateTimeFormat(dateLocale(locale), {
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(new Date(`${deliveryOn}-15T12:00:00Z`))

export function presaleTexts(
  presale: PublicPresale | null | undefined,
  t: Translate,
  locale: string
): PresaleTexts | null {
  if (!presale) return null
  const { finished, rent, deliveryOn, costPct } = presale
  const pct = (value: number) => rentPercent(value, locale)
  const usd = propertySaleMoney(presale.totalUsd, 'USD', locale)
  // The size is rounded, not the signed figure: 12,5 less reads 13, the same as 12,5 more.
  const signed = finished?.gapPct ?? 0
  const gap = Math.sign(signed) * Math.round(Math.abs(signed))
  return {
    gap: !finished
      ? t('presaleNoGap')
      : gap === 0
        ? t('presaleSame')
        : t(gap < 0 ? 'presaleCheaper' : 'presaleDearer', { pct: `${Math.abs(gap)} %` }),
    gapLabel: finished ? t('presaleGapLabel') : '',
    delivery: deliveryOn ? presaleMonth(deliveryOn, locale) : t('presaleNoDelivery'),
    deliveryLabel: deliveryOn ? t('presaleDelivery') : '',
    total:
      costPct === 0
        ? t('presaleTotalNone')
        : t(costPct === null ? 'presaleTotalUsual' : 'presaleTotal', { usd }),
    rent: rent
      ? `${t('presaleNet', { pct: pct(rent.netPct) })} ${t('presaleWait', { pct: pct(rent.decadePct) })}`
      : '',
    far: signed <= -PRESALE_FAR_BELOW_PCT,
  }
}

export const presaleMarks = (texts: PresaleTexts | null, t: Translate): PropertyCardMark[] =>
  texts?.far
    ? [{ id: 'presale-far', tone: 'warn', text: t('presaleFar'), note: t('presaleFarNote') }]
    : []
