// Lo que gasta de luz una computadora prendida las 24 horas y qué tan buena es como servidor en casa,
// en palabras y en pesos. Los watts los estima el job (`classes/computadoras/server.ts`); la tarifa es
// la vigente de UTE, la misma de `/factura-de-ute-uruguay`: un ajuste se ve sin esperar otra corrida.
//
// `app/utils` es un namespace PLANO de auto-imports: todo lo exportado lleva prefijo `computer`/`COMPUTER_`.
import type { ComputerPublicListing } from './computadorasPublic'
import { uteExtraKwhPrice } from './householdBills'

const HOURS_PER_DAY = 24
const DAYS_PER_MONTH = 30

/** El kWh que un servidor le agrega a la factura de una casa, con IVA. */
export const COMPUTER_KWH_UYU = uteExtraKwhPrice()

/** Pesos por día de tener `watts` prendidos las 24 horas. */
export const computerDailyCost = (watts: number): number =>
  ((watts * HOURS_PER_DAY) / 1000) * COMPUTER_KWH_UYU

/** Los watts promedio que entran en un gasto diario: lo que compara el filtro. */
export const computerWattsForDailyCost = (uyu: number): number =>
  Math.floor((uyu * 1000) / (HOURS_PER_DAY * COMPUTER_KWH_UYU))

const DAILY = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 1 })
const WHOLE = new Intl.NumberFormat('es-UY', { maximumFractionDigits: 0 })
/** «$ 2,7» por día; desde $ 20, sin decimales: es una estimación. */
const dailyText = (uyu: number): string => `$ ${(uyu < 20 ? DAILY : WHOLE).format(uyu)}`

type WithPower = Pick<ComputerPublicListing, 'power' | 'server'>

/** «≈ 38 W · $ 9,4 de luz por día»; null si la fila no trae el consumo. */
export function computerPowerText(listing: WithPower): string | null {
  const watts = listing.power?.averageW
  if (typeof watts !== 'number') return null
  return `≈ ${watts} W · ${dailyText(computerDailyCost(watts))} de luz por día`
}

/** «62 de 100», con «≈» si el aviso no dice el modelo del procesador. */
export function computerServerText(listing: WithPower): string | null {
  if (typeof listing.server?.score !== 'number') return null
  return `${listing.power?.approx ? '≈ ' : ''}${listing.server.score} de 100`
}

/** De qué sale el índice de servidor. Lo que el aviso no declara no aparece. */
export function computerServerBreakdown(listing: WithPower): string | null {
  const server = listing.server
  if (!server) return null
  const parts: Array<[string, number | null]> = [
    ['procesador', server.cpu],
    ['memoria', server.ram],
    ['bajo consumo', server.power],
    ['disco', server.storage],
  ]
  return parts
    .filter((part): part is [string, number] => typeof part[1] === 'number')
    .map(([label, value]) => `${label} ${value}`)
    .join(' · ')
}

export interface ComputerPowerRow {
  state: string
  watts: string
  daily: string
  monthly: string
}

/** La tabla de la ficha: cuánto gasta en cada estado, por día y por mes de 24 horas. */
export function computerPowerRows(listing: WithPower): ComputerPowerRow[] {
  const power = listing.power
  if (!power) return []
  const states: Array<[string, number | null]> = [
    ['Como servidor en casa (promedio)', power.averageW],
    ['Prendida sin hacer nada', power.idleW],
    ['Procesador a pleno', power.loadW],
    ['Procesador y placa de video a pleno', power.fullW],
  ]
  return states
    .filter((state): state is [string, number] => typeof state[1] === 'number')
    .map(([state, watts]) => ({
      state,
      watts: `${WHOLE.format(watts)} W`,
      daily: dailyText(computerDailyCost(watts)),
      monthly: `$ ${WHOLE.format(computerDailyCost(watts) * DAYS_PER_MONTH)}`,
    }))
}

/** Lo que hay que saber de cada tipo de equipo antes de dejarlo prendido todo el año. */
export function computerServerAdvice(
  listing: Pick<ComputerPublicListing, 'kind' | 'ramGb'>
): string {
  if (listing.kind === 'notebook')
    return 'Una notebook gasta poco y su batería la cubre en un corte de luz. Preguntá si la memoria se puede ampliar, limitá la carga al 80 % y revisá que la batería no esté hinchada.'
  if (listing.kind === 'desktop')
    return 'A una PC de escritorio le podés sumar memoria y discos. Si no vas a usar la placa de video, sacarla baja el consumo.'
  return 'Es chica y silenciosa. Preguntá cuánta memoria acepta y cuántos discos le entran.'
}
