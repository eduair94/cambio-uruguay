/**
 * Autonomía, batería y carga de un auto eléctrico en /autos-usados-uruguay y /autos-0km-uruguay
 * (classes/autos/electric.ts). Acá vive todo lo que el app necesita para validar, filtrar y escribir
 * esas cifras, así la tarjeta, la vista rápida, la ficha y el comparador dicen lo mismo.
 */
import { CAR_ADVISOR_FIGURES } from './carAdvisorFigures'
import type { PublicCarConnector, PublicCarEv, PublicCarRangeCycle } from './carsPublic'

/** Los escalones del filtro «Autonomía desde», en km con una carga. */
export const CAR_RANGE_STEPS = [200, 300, 400, 500] as const

const CAR_RANGE_BASES = ['advert', 'version', 'model', 'sellers'] as const
const CAR_BATTERY_BASES = ['advert', 'version', 'model'] as const
const CAR_RANGE_CYCLES: readonly PublicCarRangeCycle[] = ['NEDC', 'WLTP', 'CLTC']
export const CAR_CONNECTOR_LABELS: Record<PublicCarConnector, string> = {
  tipo2: 'Tipo 2',
  ccs2: 'CCS2',
  gbt: 'GB/T',
  tipo1: 'Tipo 1',
  chademo: 'CHAdeMO',
  schuko: 'Schuko',
}
const CAR_CONNECTORS = Object.keys(CAR_CONNECTOR_LABELS) as PublicCarConnector[]

const numberIn = (value: unknown, min: number, max: number): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max ? value : null

/** El dato de la base, rearmado campo por campo: lo que no tiene sentido no se publica. */
export function carElectricRow(value: unknown): PublicCarEv | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, Record<string, unknown> | null | undefined>
  const km = numberIn(row.range?.km, 60, 900)
  const rangeBasis = CAR_RANGE_BASES.find(item => item === row.range?.basis)
  const kwh = numberIn(row.battery?.kwh, 10, 150)
  const batteryBasis = CAR_BATTERY_BASES.find(item => item === row.battery?.basis)
  const minutes = numberIn(row.charge?.minutes, 10, 840)
  const connectors: unknown = row.connectors
  const ev: PublicCarEv = {
    range:
      km !== null && rangeBasis
        ? {
            km: Math.round(km),
            basis: rangeBasis,
            cycle: CAR_RANGE_CYCLES.find(item => item === row.range?.cycle) ?? null,
          }
        : null,
    battery: kwh !== null && batteryBasis ? { kwh, basis: batteryBasis } : null,
    connectors: Array.isArray(connectors)
      ? CAR_CONNECTORS.filter(item => connectors.includes(item))
      : [],
    charge:
      minutes === null
        ? null
        : { minutes: Math.round(minutes), speed: row.charge?.speed === 'fast' ? 'fast' : 'slow' },
  }
  return ev.range || ev.battery || ev.connectors.length || ev.charge ? ev : null
}

/** «380 km» si lo dice el aviso; «≈ 395 km» si sale del registro o de otros avisos. */
export const formatCarRange = (ev: PublicCarEv | null | undefined): string | null =>
  ev?.range ? `${ev.range.basis === 'advert' ? '' : '≈ '}${ev.range.km}\u00A0km` : null

const kwhText = (kwh: number): string =>
  kwh.toLocaleString('es-UY', { maximumFractionDigits: 1, useGrouping: false })
/** «60,2 kWh», con el mismo «≈». */
export const formatCarBattery = (ev: PublicCarEv | null | undefined): string | null =>
  ev?.battery
    ? `${ev.battery.basis === 'advert' ? '' : '≈ '}${kwhText(ev.battery.kwh)}\u00A0kWh`
    : null

/** De dónde sale la autonomía, en una oración. */
export function carRangeSource(ev: PublicCarEv | null | undefined): string | null {
  const range = ev?.range
  if (!range) return null
  if (range.basis === 'advert')
    return range.cycle
      ? `Lo dice el aviso, medido en el ciclo ${range.cycle}.`
      : 'Lo dice el aviso, sin aclarar cómo se midió.'
  if (range.basis === 'version')
    return 'El aviso no la dice: es la oficial de su versión 0 km, en el registro de URSEA.'
  if (range.basis === 'model')
    return 'El aviso no la dice: es la oficial del modelo 0 km, en el registro de URSEA.'
  return 'El aviso no la dice: es la que declaran otros vendedores del mismo modelo.'
}

/** «Tipo 2 · CCS2». */
export const carConnectorsText = (ev: PublicCarEv | null | undefined): string | null =>
  ev?.connectors.length ? ev.connectors.map(item => CAR_CONNECTOR_LABELS[item]).join(' · ') : null

/** «30 min en carga rápida», «6 h 30 min en carga lenta». */
export function carChargeText(ev: PublicCarEv | null | undefined): string | null {
  if (!ev?.charge) return null
  const { minutes, speed } = ev.charge
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  const time =
    minutes <= 60 ? `${minutes} min` : [`${hours} h`, rest ? `${rest} min` : ''].join(' ').trim()
  return `${time} en carga ${speed === 'fast' ? 'rápida' : 'lenta'}`
}

/** Lo que sale llenar la batería en casa, en pesos, a la tarifa residencial simple de UTE con IVA. */
export const carFullChargeUyu = (ev: PublicCarEv | null | undefined): number | null =>
  ev?.battery ? Math.round((ev.battery.kwh * CAR_ADVISOR_FIGURES.kwhUyu.value) / 10) * 10 : null
