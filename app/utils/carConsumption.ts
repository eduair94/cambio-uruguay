import { CAR_ADVISOR_FIGURES } from './carAdvisorFigures'
import type { CarInsightCosts } from './carInsight'
import type { PublicCarFuel, PublicCarFuelEconomy } from './carsPublic'
import {
  CAR_ECONOMY_UNIT_LABELS,
  carFuelEconomySourceIn,
  formatEconomyNumber,
  type CarEconomyUnit,
} from './carEconomyUnits'

export type { CarEconomyUnit } from './carEconomyUnits'

const pesos = (value: number): string => `$ ${Math.round(value).toLocaleString('es-UY')}`

export interface CarConsumptionFigure {
  electric: boolean
  /** "18,5", sin unidad. */
  value: string
  unitShort: string
  unitLong: string
  /** No lo dice el aviso: sale de otros avisos, del modelo o de un promedio. */
  estimated: boolean
  /** De dónde sale el número y, si hay precio, cuánto cuestan 100 km, en una o dos oraciones. */
  note: string
  /** Lo que cuestan 100 km en pesos; null sin precio de combustible. */
  cost100Uyu: number | null
}

/** "2/12": el día del precio, para que nadie lea el de hoy cuando es el de la semana pasada. */
const shortDate = (iso: string | null | undefined): string | null => {
  if (!iso) return null
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return new Intl.DateTimeFormat('es-UY', {
    day: 'numeric',
    month: 'numeric',
    timeZone: 'America/Montevideo',
  }).format(date)
}

/**
 * Todo lo que dice el bloque «Consumo» de la vista rápida y de la ficha. Null si no hay nada que
 * decir: sin consumo del aviso, sin estimación y sin combustible conocido, el bloque no aparece.
 *
 * `costs` es la parte de costos del análisis de la ficha (utils/carInsight.ts): trae los precios
 * de la nafta y el gasoil del día y, si el aviso no dice nada, un consumo típico.
 */
export function carConsumptionFigure(input: {
  fuel: PublicCarFuel | null
  economy: PublicCarFuelEconomy | null
  costs?: CarInsightCosts | null
  unit: CarEconomyUnit
}): CarConsumptionFigure | null {
  const { economy, costs, unit } = input
  const fuel = input.fuel ?? costs?.fuel ?? null

  if (fuel === 'electrico') {
    const kwh = costs?.consumption ?? CAR_ADVISOR_FIGURES.evKwhPer100Km.value
    const cost = kwh * CAR_ADVISOR_FIGURES.kwhUyu.value
    const labels = CAR_ECONOMY_UNIT_LABELS.electric[unit]
    return {
      electric: true,
      value: formatEconomyNumber(kwh, unit),
      unitShort: labels.short,
      unitLong: labels.long,
      estimated: true,
      note: 'Estimado con el promedio de los eléctricos (no lo declara el aviso), a la tarifa residencial de UTE. Es la misma cuenta que usa el asesor de compra.',
      cost100Uyu: Math.round(cost),
    }
  }

  const per100 = economy?.litersPer100Km ?? costs?.consumption ?? null
  if (per100 === null || !(per100 > 0)) return null
  const labels = CAR_ECONOMY_UNIT_LABELS.fuel[unit]
  const source = economy
    ? carFuelEconomySourceIn(economy, unit)
    : 'Estimado: el consumo típico de un auto así; el aviso no lo dice.'

  const prices = costs?.fuelPrices
  const diesel = (fuel ?? costs?.fuel) === 'diesel'
  const price = prices ? (diesel ? prices.gasoil50s : prices.super95) : null
  let cost100Uyu: number | null = null
  let costSentence = ''
  if (price && price > 0) {
    cost100Uyu = Math.round(per100 * price)
    const product = diesel ? 'gasoil' : 'nafta súper'
    const when = shortDate(prices?.asOf)
    const priceText = `${product} a $ ${price.toLocaleString('es-UY')} (ANCAP${when ? `, ${when}` : ''})`
    costSentence = ` Con ${priceText}, 100 km cuestan ≈ ${pesos(cost100Uyu)}.`
  }
  return {
    electric: false,
    value: formatEconomyNumber(per100, unit),
    unitShort: labels.short,
    unitLong: labels.long,
    estimated: economy?.basis !== 'advert',
    note: `${source}${costSentence}`,
    cost100Uyu,
  }
}
