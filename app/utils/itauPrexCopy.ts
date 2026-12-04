import { formatUYU } from '~/utils/format'
import { PREX_CUMULATIVE_CAP_USD } from '~/utils/transferFees'

/**
 * Lo que la página `/cambiar-dolares-itau-prex-uruguay` puede afirmar hoy. Un día en que
 * Prex paga menos que Itaú la página lo dice, en vez de prometer una ganancia que no existe.
 */
export type ItauPrexState =
  | { kind: 'gain'; gapPerThousand: number }
  | { kind: 'worse'; itauBuy: number; prexBuy: number }
  | { kind: 'unknown' }

const isRate = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0

export function itauPrexState(
  itauBuy: number | null | undefined,
  prexBuy: number | null | undefined
): ItauPrexState {
  if (!isRate(itauBuy) || !isRate(prexBuy)) return { kind: 'unknown' }
  const gapPerThousand = Math.round((prexBuy - itauBuy) * 1_000)
  if (gapPerThousand <= 0) return { kind: 'worse', itauBuy, prexBuy }
  return { kind: 'gain', gapPerThousand }
}

/** Título sin la marca (la agrega la página): con ganancia, la cifra va adentro. */
export function itauPrexTitle(s: ItauPrexState): string {
  if (s.kind === 'gain') return `Itaú → Prex: ${formatUYU(s.gapPerThousand, 0)} más por US$ 1.000`
  return 'Cambiar dólares de Itaú en Prex, sin comisiones'
}

/** El mes en que la proyección pasa el acumulado de cargas de Prex, dicho en voz alta. */
export function capMonthNotice(capMonth: number | null): string | null {
  if (capMonth === null) return null
  const cap = PREX_CUMULATIVE_CAP_USD.toLocaleString('es-UY')
  return `En el mes ${capMonth} pasás los US$ ${cap} acumulados: Prex te va a pedir información adicional para seguir cargando.`
}

/** El campo «por mes»: cualquier cosa que no sea un número finito y no negativo vale 0. */
export function parseMonthlyUsd(v: unknown): number {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() !== '' ? Number(v) : NaN
  return Number.isFinite(n) && n >= 0 ? n : 0
}
