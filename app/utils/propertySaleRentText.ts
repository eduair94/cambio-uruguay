import { dateLocale } from './format'
import {
  rentFigures,
  type PropertySaleRentability,
  type RentBasis,
  type RentFigures,
} from './propertyRentability'
import { propertySaleMoney } from './propertySales'

/** El `t` de la página con `propertySalesMessages` (claves `roi*` y `scope*`). */
type Translate = (key: string, values?: Record<string, unknown>) => string

export interface PropertySaleRentTexts {
  /** «5,2 %»: la parte del precio pedido que da un año de alquiler, o un enero. */
  pct: string
  /** «bruto al año»: qué mide ese porcentaje. */
  pctLabel: string
  /** «U$S 1.150»: el alquiler estimado de un mes, o de un enero. */
  income: string
  /** «de alquiler por mes»: qué mide ese monto. */
  incomeLabel: string
  /** «Se paga con 19 años de alquiler». */
  payback: string
  /** «estimado con 13 avisos del barrio»: en qué se apoya la cifra. */
  sample: string
  /**
   * Las dos cifras en un renglón, para la vista rápida y el comparador. Su rótulo ya dice «Alquiler
   * todo el año», así que el monto va con «por mes» y no con «de alquiler por mes».
   */
  summary: string
}

/** «5,2 %»: un porcentaje de rentabilidad, escrito igual en todo /venta-viviendas-uruguay. */
export const rentPercent = (value: number, locale: string) =>
  `${new Intl.NumberFormat(dateLocale(locale), { maximumFractionDigits: 1 }).format(value)} %`

/** El prefijo de las claves de cada alquiler: `roiAnnual…`, `roiSeason…`. */
const rentMessage = (basis: RentBasis, name: string) =>
  `roi${basis === 'annual' ? 'Annual' : 'Season'}${name}`

/**
 * Las cifras de rentabilidad de un aviso de venta escritas una sola vez: la tarjeta, la vista
 * rápida y el comparador de /venta-viviendas-uruguay dicen lo mismo con las mismas palabras
 * (docs/app/PROPERTY_YIELD.md). Los montos son dólares: la estimación se calcula en dólares.
 */
export function propertySaleRentTexts(
  figures: RentFigures,
  t: Translate,
  locale: string
): PropertySaleRentTexts {
  const pct = rentPercent(figures.pct, locale)
  const pctLabel = t(rentMessage(figures.basis, 'Pct'))
  const income = propertySaleMoney(figures.incomeUsd, 'USD', locale)
  const incomeLabel = t(rentMessage(figures.basis, 'Income'))
  return {
    pct,
    pctLabel,
    income,
    incomeLabel,
    payback: t(rentMessage(figures.basis, 'Payback'), { n: Math.round(figures.payback) }),
    sample: t(rentMessage(figures.basis, 'Sample'), {
      n: figures.n,
      scope: t(`scope${figures.scope}`),
    }),
    summary: `${income} ${t(rentMessage(figures.basis, 'Per'))} · ${pct} ${pctLabel}`,
  }
}

export interface PropertySaleRentSummary {
  basis: RentBasis
  /** «Alquiler todo el año, estimado». */
  label: string
  /** Las dos cifras de ese alquiler, o `null` si el aviso no tiene esa estimación. */
  summary: string | null
}

/**
 * Los dos alquileres de un aviso, un renglón cada uno y siempre los dos: la vista rápida saltea el
 * que no tiene estimación y el comparador escribe que no la hay.
 */
export function propertySaleRentSummaries(
  estimate: PropertySaleRentability | null | undefined,
  t: Translate,
  locale: string
): PropertySaleRentSummary[] {
  return (['annual', 'season'] as const).map(basis => {
    const figures = rentFigures(estimate, basis)
    return {
      basis,
      label: t(rentMessage(basis, 'Fact')),
      summary: figures && propertySaleRentTexts(figures, t, locale).summary,
    }
  })
}
