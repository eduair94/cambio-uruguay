import { calendarioDe } from '~/utils/feriadosAnuales'
import { formatUSD, formatUYU } from '~/utils/format'
import { itauPrexState, type Direction, type ItauPrexRates } from '~/utils/itauPrexCopy'
import { INSTANT_TRANSFER_CAP, PREX_DAILY_LOAD_CAP_USD } from '~/utils/transferFees'

/**
 * Cómo mover el monto entre Itaú y Prex para que todo llegue al instante.
 *
 * La instantánea corta en $ 22.000 o US$ 500 POR TRANSFERENCIA, en Itaú y en Prex, así que
 * mover más obliga a partir. Se parte en partes iguales y nunca en «tope + resto»: con dos o
 * más partes cada una pasa medio tope, y ninguna carga a Prex cae en la franja que se cobra.
 */

/** Estimado a la vista de la persona: un minuto por transferencia contando el código por SMS. */
export const TRANSFER_MINUTES_ESTIMATE = 1
/** Y uno por cada cambio dentro de Prex. */
export const EXCHANGE_MINUTES_ESTIMATE = 1
/**
 * Por encima de esto el plan serían más de diez días de cargas a Prex: no se arma (y un número
 * absurdo escrito en el campo no puede trabar la página armando miles de días).
 */
export const PLAN_MAX_USD = 100_000

/** El monto redondeado a entero, en `ceil(monto / tope)` partes que difieren a lo sumo en 1. */
export function splitEqual(amount: number, cap: number): number[] {
  const total = Math.round(amount)
  if (!(total > 0) || !(cap > 0) || !Number.isFinite(total)) return []
  // Un tope de partes para que ningún monto pida un arreglo imposible de armar.
  if (total / cap > 10_000) return []
  const n = Math.ceil(total / cap)
  const base = Math.floor(total / n)
  const extra = total - base * n
  return Array.from({ length: n }, (_, i) => base + (i < extra ? 1 : 0))
}

export interface PlanLeg {
  currency: 'USD' | 'UYU'
  parts: number[]
}

export interface PlanDay {
  outbound: PlanLeg
  /** Lo que entra al cambio y lo que sale, en la moneda de cada tramo. */
  exchange: { from: number; to: number }
  back: PlanLeg
}

export interface TransferPlan {
  direction: Direction
  days: PlanDay[]
  transfers: number
  minutes: number
  /**
   * Cuándo ofrecer la ida en una sola transferencia común: `single` si es un día, `perDay` si el
   * plan va en varios días (una común por día, nunca por el total: Prex no admite cargar más de
   * US$ 10.000 por día), `null` si la ida ya entra en una instantánea o si comprar pasa el tope
   * diario de Prex, que no se sabe cómo cuenta una carga en pesos.
   */
  commonOffer: 'single' | 'perDay' | null
  /** Comprar más del tope diario de Prex: no se sabe cómo cuenta una carga en pesos. */
  pesosLoadNotice: string | null
}

const usdLeg = (amount: number): PlanLeg => ({
  currency: 'USD',
  parts: splitEqual(amount, INSTANT_TRANSFER_CAP.USD),
})
const uyuLeg = (amount: number): PlanLeg => ({
  currency: 'UYU',
  parts: splitEqual(amount, INSTANT_TRANSFER_CAP.UYU),
})

/** «4 × US$ 500», «2 × US$ 334 y 1 × US$ 333», o «una de US$ 300» si es una sola. */
export function partsLabel(leg: PlanLeg): string {
  const money = (n: number) => (leg.currency === 'USD' ? formatUSD(n, 0) : formatUYU(n, 0))
  if (leg.parts.length === 1) return `una de ${money(leg.parts[0]!)}`
  const groups = new Map<number, number>()
  for (const p of leg.parts) groups.set(p, (groups.get(p) ?? 0) + 1)
  return [...groups].map(([value, count]) => `${count} × ${money(value)}`).join(' y ')
}

/**
 * `prexRate`: la compra de Prex al vender, su venta al comprar. Vender se parte en días de hasta
 * US$ 10.000 (el tope diario de carga de Prex, escrito en dólares); comprar va en un día, porque
 * no se sabe cómo cuenta Prex una carga en pesos, y lo dice.
 */
export function transferPlan(
  direction: Direction,
  amountUsd: number,
  prexRate: number | null
): TransferPlan | null {
  const usd = Math.round(amountUsd)
  if (!(usd > 0) || usd > PLAN_MAX_USD) return null
  if (typeof prexRate !== 'number' || !(prexRate > 0)) return null

  let days: PlanDay[]
  let pesosLoadNotice: string | null = null
  if (direction === 'vender') {
    days = splitEqual(usd, PREX_DAILY_LOAD_CAP_USD).map(day => {
      const pesos = Math.round(day * prexRate)
      return { outbound: usdLeg(day), exchange: { from: day, to: pesos }, back: uyuLeg(pesos) }
    })
  } else {
    const pesos = Math.round(usd * prexRate)
    days = [{ outbound: uyuLeg(pesos), exchange: { from: pesos, to: usd }, back: usdLeg(usd) }]
    if (usd > PREX_DAILY_LOAD_CAP_USD) {
      const cap = formatUYU(Math.round(PREX_DAILY_LOAD_CAP_USD * prexRate), 0)
      pesosLoadNotice = `Prex fija su tope diario de carga en USD 10.000 y no aclara cómo cuenta una carga en pesos: si vas a cargar más de ${cap} en un día, confirmalo con Prex.`
    }
  }

  const transfers = days.reduce((n, d) => n + d.outbound.parts.length + d.back.parts.length, 0)
  return {
    direction,
    days,
    transfers,
    minutes: transfers * TRANSFER_MINUTES_ESTIMATE + days.length * EXCHANGE_MINUTES_ESTIMATE,
    commonOffer:
      (days[0]?.outbound.parts.length ?? 0) <= 1 || pesosLoadNotice
        ? null
        : days.length > 1
          ? 'perDay'
          : 'single',
    pesosLoadNotice,
  }
}

/**
 * El plan que dibuja la página: sólo si hoy conviene en esa dirección. Sin una de las dos
 * pizarras no hay cuenta, y el día que Prex está peor la página no da instrucciones para hacerlo
 * igual.
 */
export function planFor(
  direction: Direction,
  rates: ItauPrexRates,
  monthlyUsd: number
): TransferPlan | null {
  if (itauPrexState(direction, rates).kind !== 'gain') return null
  const prexRate = direction === 'comprar' ? rates.prexSell : rates.prexBuy
  return transferPlan(direction, monthlyUsd, prexRate ?? null)
}

/** El corte de la transferencia común desde Itaú a otro banco del país, en hora de Montevideo. */
export const COMMON_TRANSFER_CUTOFF_HOUR = 16
/** Uruguay no tiene horario de verano desde 2015. */
const MONTEVIDEO_OFFSET_HOURS = -3
const WEEKDAYS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

export type Arrival = { kind: 'today' } | { kind: 'next'; iso: string; label: string }

const isoOf = (d: Date) => d.toISOString().slice(0, 10)

/**
 * Hábil = lunes a viernes que no sea feriado. Conservador a propósito: si un feriado laborable no
 * cierra los bancos, la página dice «el lunes» cuando podía decir «hoy», nunca al revés.
 */
function isBusinessDay(d: Date, holidays: Map<number, Set<string>>): boolean {
  const dow = d.getUTCDay()
  if (dow === 0 || dow === 6) return false
  const year = d.getUTCFullYear()
  let set = holidays.get(year)
  if (!set) {
    set = new Set(calendarioDe(year).map(f => f.observado))
    holidays.set(year, set)
  }
  return !set.has(isoOf(d))
}

/**
 * Cuándo se acredita una sola transferencia común hecha ahora. Depende del reloj: la página la
 * calcula en el navegador, nunca en el HTML del servidor, que el borde guarda horas.
 */
export function commonTransferArrival(now: Date): Arrival {
  // Un Date cuyos campos UTC son la hora de pared de Montevideo.
  const local = new Date(now.getTime() + MONTEVIDEO_OFFSET_HOURS * 3_600_000)
  const holidays = new Map<number, Set<string>>()
  if (isBusinessDay(local, holidays) && local.getUTCHours() < COMMON_TRANSFER_CUTOFF_HOUR) {
    return { kind: 'today' }
  }
  const day = new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()))
  do {
    day.setUTCDate(day.getUTCDate() + 1)
  } while (!isBusinessDay(day, holidays))
  return {
    kind: 'next',
    iso: isoOf(day),
    label: `el ${WEEKDAYS[day.getUTCDay()]} ${day.getUTCDate()}/${day.getUTCMonth() + 1}`,
  }
}
