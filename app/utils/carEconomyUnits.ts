import type { PublicCarFuelEconomy } from './carsPublic'

/**
 * El consumo de un auto como lo lee una persona en Uruguay.
 *
 * El directorio mide y filtra en litros cada 100 km (classes/autos/fuelEconomy.ts), pero acá casi
 * todos los vendedores escriben y piensan en kilómetros por litro: «hace 14 km por litro». Desde el
 * 2026-12-02 se muestra en km/L por defecto, con L/100 km a un toque, y la elección se recuerda
 * (composables/useCarEconomyUnit.ts). Un eléctrico no gasta litros: va en km por kWh o kWh cada
 * 100 km, con la misma preferencia («distancia por unidad» o «unidades cada 100 km»).
 */
export type CarEconomyUnit = 'distance' | 'per100'
export const CAR_ECONOMY_UNITS: readonly CarEconomyUnit[] = ['distance', 'per100']
export const DEFAULT_CAR_ECONOMY_UNIT: CarEconomyUnit = 'distance'
export const CAR_ECONOMY_UNIT_STORAGE_KEY = 'cu-car-economy-unit'

export const normalizeCarEconomyUnit = (value: unknown): CarEconomyUnit =>
  CAR_ECONOMY_UNITS.includes(value as CarEconomyUnit)
    ? (value as CarEconomyUnit)
    : DEFAULT_CAR_ECONOMY_UNIT

const oneDecimal = (value: number): string =>
  (Math.round(value * 10) / 10).toLocaleString('es-UY', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  })

/** Los rótulos de la unidad: corto para la tarjeta y el selector, largo debajo del número. */
export const CAR_ECONOMY_UNIT_LABELS = {
  fuel: {
    distance: { short: 'km/L', long: 'km por litro' },
    per100: { short: 'L/100 km', long: 'litros cada 100 km' },
  },
  electric: {
    distance: { short: 'km/kWh', long: 'km por kWh' },
    per100: { short: 'kWh/100 km', long: 'kWh cada 100 km' },
  },
} as const

/** Unidades cada 100 km a la unidad pedida: 100 / x es la misma cuenta en las dos direcciones. */
export const economyValue = (per100: number, unit: CarEconomyUnit): number =>
  unit === 'per100' ? per100 : 100 / per100

/** "14,3" o "7,0", sin unidad. */
export const formatEconomyNumber = (per100: number, unit: CarEconomyUnit): string =>
  oneDecimal(economyValue(per100, unit))

/** La otra unidad: a la que pasa el botón de la celda. */
export const otherEconomyUnit = (unit: CarEconomyUnit): CarEconomyUnit =>
  unit === 'distance' ? 'per100' : 'distance'

/** "14,3 km/L", o "14,3 km por litro" con `long`; en un eléctrico, por kWh. */
export const formatEconomy = (
  per100: number,
  unit: CarEconomyUnit,
  options: { electric?: boolean; long?: boolean } = {}
): string => {
  const label = CAR_ECONOMY_UNIT_LABELS[options.electric ? 'electric' : 'fuel'][unit]
  return `${formatEconomyNumber(per100, unit)} ${options.long ? label.long : label.short}`
}

/**
 * El tope del filtro de consumo, que se guarda en litros cada 100 km: gastar «hasta 7 L/100 km» es
 * hacer «al menos 14,3 km/L».
 */
export const economyCapLabel = (per100: number, unit: CarEconomyUnit): string =>
  unit === 'per100'
    ? `Hasta ${per100.toLocaleString('es-UY')} ${CAR_ECONOMY_UNIT_LABELS.fuel.per100.short}`
    : `Al menos ${formatEconomy(per100, unit)}`

/** De dónde sale el consumo, dicho entero, en la unidad pedida. Una estimación nunca se presenta
 * como dato del aviso: dice cuántos vendedores la sostienen y de qué autos. */
export function carFuelEconomySourceIn(
  economy: PublicCarFuelEconomy,
  unit: CarEconomyUnit
): string {
  const label = CAR_ECONOMY_UNIT_LABELS.fuel[unit].short
  if (economy.basis === 'advert') {
    const parts = [
      economy.city !== null ? `ciudad ${formatEconomyNumber(economy.city, unit)} ${label}` : null,
      economy.highway !== null
        ? `ruta ${formatEconomyNumber(economy.highway, unit)} ${label}`
        : null,
    ].filter(Boolean)
    return parts.length ? `Según el aviso: ${parts.join(', ')}.` : 'Según el aviso.'
  }
  const sellers = economy.sellers ?? 0
  if (economy.basis === 'model_engine')
    return `Estimado: lo que declaran ${sellers} vendedores del mismo modelo y motor.`
  if (economy.basis === 'model')
    return `Estimado: lo que declaran ${sellers} vendedores del mismo modelo.`
  return `Estimación gruesa: lo que declaran ${sellers} vendedores de autos con el mismo motor y combustible.`
}
