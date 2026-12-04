import { parseAmount } from '~/utils/conversion'
import { formatUYU } from '~/utils/format'
import {
  evaluateRoute,
  PREX_CUMULATIVE_CAP_USD,
  projectMonthlyRoute,
  type MonthlyProjection,
} from '~/utils/transferFees'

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

/**
 * El campo «por mes»: cualquier cosa que no sea un número finito y no negativo vale 0.
 * Se escribe como en Uruguay: «2.000» son dos mil (un punto seguido de grupos de tres
 * cifras es de miles) y «1.000,5» lleva coma decimal.
 */
export function parseMonthlyUsd(v: unknown): number {
  if (typeof v !== 'number' && typeof v !== 'string') return 0
  const raw =
    typeof v === 'string' && /^\s*\d{1,3}(?:\.\d{3})+\s*$/.test(v) ? v.replace(/\./g, '') : v
  const n = parseAmount(raw)
  return Number.isFinite(n) && n >= 0 ? n : 0
}

/** Lo que dibuja la página. `null` donde no hay con qué hacer la cuenta: nunca un número inventado. */
export interface ItauPrexFigures {
  state: ItauPrexState
  /** Por US$ 1.000 con la pizarra de hoy. */
  today: { fees: number | null; net: number | null }
  /** Los doce meses, sólo si hoy conviene y hay un monto. */
  year: MonthlyProjection | null
  /** Topes que pisa el monto mensual. */
  warnings: string[]
  capNotice: string | null
}

export function itauPrexFigures(
  itauBuy: number | null | undefined,
  prexBuy: number | null | undefined,
  monthlyUsd: number
): ItauPrexFigures {
  const state = itauPrexState(itauBuy, prexBuy)
  if (state.kind === 'unknown') {
    return { state, today: { fees: null, net: null }, year: null, warnings: [], capNotice: null }
  }
  const homeBuy = itauBuy as number
  const viaBuy = prexBuy as number
  const route = (amountUsd: number) =>
    evaluateRoute({ amountUsd, home: 'itau', via: 'prex', homeBuy, viaBuy, returnLeg: true })
  const perThousand = route(1_000)
  const year =
    state.kind === 'gain' && monthlyUsd > 0
      ? projectMonthlyRoute({ monthlyUsd, home: 'itau', via: 'prex', homeBuy, viaBuy })
      : null
  return {
    state,
    today: { fees: perThousand.feesUyu, net: perThousand.netUyu },
    year,
    warnings: monthlyUsd > 0 ? route(monthlyUsd).warnings : [],
    capNotice: year ? capMonthNotice(year.capMonth) : null,
  }
}
