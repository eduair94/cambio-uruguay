// La cabecera de la ficha de un auto (pages/autos-usados-uruguay/[key].vue): lo que la persona vino
// a ver en la primera pantalla, armado como datos para que la ficha, su barra fija del celular y los
// tests digan lo mismo.
//
// Por qué arriba: Clarity y GA4 (12/12/2026, fichas de autos desde Uruguay) miden que en el celular
// se lee en promedio el 23 % de la página y que sólo 61 de 804 vistas llegan al 90 %. El veredicto
// sobre el precio estaba a ~7.000 px; ahora tiene una línea junto al precio y el análisis completo
// sigue en su sección.
import type { CarInsight, CarInsightVerdict } from './carInsight'
import {
  CAR_COLOR_LABELS,
  CAR_FUEL_LABELS,
  CAR_SELLER_LABELS,
  CAR_TRANSMISSION_LABELS,
  carYearText,
  formatCarBody,
  formatCarFuelEconomy,
  formatCarKm,
} from './cars'
import type { CarEconomyUnit } from './carEconomyUnits'
import { carRangeSource, formatCarBattery, formatCarRange } from './carElectric'
import { formatCarSize } from './carSize'
import type { PublicCarListing } from './carsPublic'
import type { MaybeClosed } from './closedScope'
import { quickFacts, type QuickViewFact } from './directoryQuickView'

export interface CarKeyFact {
  icon: string
  text: string
}

/** Las cinco cosas que se miran antes que nada: año, kilómetros, combustible, caja y dónde está. */
export function carKeyFacts(car: PublicCarListing): CarKeyFact[] {
  const place = [car.neighborhood, car.department].filter(Boolean).join(', ')
  const year = carYearText(car)
  const facts: (CarKeyFact | null)[] = [
    year ? { icon: 'mdi-calendar-blank-outline', text: year } : null,
    car.km === null ? null : { icon: 'mdi-speedometer', text: formatCarKm(car.km) },
    car.fuel ? { icon: 'mdi-gas-station-outline', text: CAR_FUEL_LABELS[car.fuel] } : null,
    car.transmission
      ? { icon: 'mdi-car-shift-pattern', text: CAR_TRANSMISSION_LABELS[car.transmission] }
      : null,
    place ? { icon: 'mdi-map-marker-outline', text: place } : null,
  ]
  return facts.filter((fact): fact is CarKeyFact => !!fact)
}

const CAR_RANGE_FACT = 'Autonomía'
const CAR_BATTERY_FACT = 'Batería'
/** El rótulo de la celda que lleva el botón de unidad. */
export const CAR_CONSUMPTION_FACT = 'Consumo'

/**
 * El resto de los datos del auto, en la grilla de la vista rápida (`<FactsGrid>`). Una estimación
 * conserva su «≈» y la ficha explica el signo una sola vez debajo, en vez de un párrafo por celda.
 */
export function carSpecFacts(
  car: PublicCarListing,
  options: { economyUnit?: CarEconomyUnit; electricRange?: string | null } = {}
): QuickViewFact[] {
  return quickFacts([
    ['Versión', [car.trim, car.engine].filter(Boolean).join(' · ')],
    ['Carrocería', formatCarBody(car.body)],
    ['Tamaño', formatCarSize(car.size)],
    [CAR_CONSUMPTION_FACT, formatCarFuelEconomy(car.fuelEconomy, options.economyUnit)],
    [CAR_RANGE_FACT, formatCarRange(car.ev) ?? options.electricRange],
    [CAR_BATTERY_FACT, formatCarBattery(car.ev)],
    ['Puertas', car.doors ? `${car.doors} puertas` : null],
    ['Color', car.color ? (CAR_COLOR_LABELS[car.color] ?? car.color) : null],
    ['Vende', car.dealerName || (car.sellerType && CAR_SELLER_LABELS[car.sellerType])],
  ])
}

/** Hay algún «≈» en la grilla: la ficha dice una vez qué significa. El de la autonomía lo explica su propia línea. */
export const carSpecFactsEstimated = (facts: readonly QuickViewFact[]): boolean =>
  facts.some(
    fact =>
      fact.value.startsWith('≈ ') &&
      fact.label !== CAR_RANGE_FACT &&
      fact.label !== CAR_BATTERY_FACT
  )

/** La línea bajo la grilla de un eléctrico: de dónde sale su autonomía. Null si no hay ninguna. */
export const carRangeFactSource = (
  car: Pick<PublicCarListing, 'ev'>,
  registered: boolean
): string | null =>
  carRangeSource(car.ev) ??
  (registered
    ? 'El aviso no dice la versión: la autonomía va de la menor a la mayor de sus versiones 0 km, en el registro de URSEA.'
    : null)

export const CAR_VERDICT_LABELS: Record<CarInsightVerdict, string> = {
  'muy-bajo': 'Muy por debajo del mercado',
  bajo: 'Por debajo del mercado',
  justo: 'En el precio del mercado',
  alto: 'Por encima del mercado',
  'muy-alto': 'Muy por encima del mercado',
}

export interface CarVerdictSummary {
  verdict: CarInsightVerdict
  label: string
  /** Una oración, contra lo mismo que el veredicto: la mediana o el precio corregido por km. */
  text: string
}

/** El veredicto en una línea, para ponerlo junto al precio. Null si no hay comparables medidos. */
export function carVerdictSummary(
  insight: Pick<CarInsight, 'position' | 'km'> | null | undefined,
  car: Pick<PublicCarListing, 'model' | 'condition'> & MaybeClosed
): CarVerdictSummary | null {
  const position = insight?.position
  if (!position) return null
  const byKm = position.verdictBasis === 'km' && insight?.km
  const gap = byKm ? insight.km!.gap : position.gap
  const years =
    position.yearFrom === position.yearTo
      ? String(position.yearFrom)
      : `${position.yearFrom}–${position.yearTo}`
  const against = byKm
    ? 'lo esperable para su año y sus kilómetros'
    : car.condition === 'new'
      ? `la mediana de ${position.n} ${car.model} 0 km de su misma versión`
      : `la mediana de ${position.n} ${car.model} ${years} comparables`
  const pct = `${Math.round(Math.abs(gap) * 100)} %`
  const asks = car.closed ? 'Pedía' : 'Pide'
  const text =
    Math.abs(gap) < 0.01
      ? `${asks} lo mismo que ${against}.`
      : `${asks} ${pct} ${gap > 0 ? 'más' : 'menos'} que ${against}.`
  return { verdict: position.verdict, label: CAR_VERDICT_LABELS[position.verdict], text }
}
