import { parseAmount } from '~/utils/conversion'
import { formatUYU } from '~/utils/format'
import {
  evaluateRoute,
  PREX_CUMULATIVE_CAP_USD,
  PREX_SMALL_LOAD_UYU,
  PREX_SMALL_LOAD_USD,
  projectMonthlyRoute,
  transferFee,
  type MonthlyProjection,
} from '~/utils/transferFees'

/**
 * Las dos operaciones de `/cambiar-dolares-itau-prex-uruguay`: vender dólares (Prex compra más
 * caro que Itaú) o comprarlos (Prex vende más barato). Vender es la de siempre y no lleva
 * parámetro en la URL; `?direccion=comprar` es la otra.
 */
export type Direction = 'vender' | 'comprar'

export function parseDirection(q: unknown): Direction {
  return q === 'comprar' ? 'comprar' : 'vender'
}

/** Las cuatro pizarras. Cada dirección mira dos: compras para vender, ventas para comprar. */
export interface ItauPrexRates {
  itauBuy: number | null | undefined
  itauSell: number | null | undefined
  prexBuy: number | null | undefined
  prexSell: number | null | undefined
}

/**
 * Lo que la página puede afirmar hoy en esa dirección. Un día en que Prex está peor que Itaú la
 * página lo dice, en vez de prometer una ganancia que no existe.
 */
export type ItauPrexState =
  | { kind: 'gain'; gapPerThousand: number }
  | { kind: 'worse'; itau: number; prex: number }
  | { kind: 'unknown' }

const isRate = (v: number | null | undefined): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v > 0

/** Las dos tasas de la dirección, o `null` si falta alguna. */
function ratesFor(direction: Direction, r: ItauPrexRates): { itau: number; prex: number } | null {
  const itau = direction === 'vender' ? r.itauBuy : r.itauSell
  const prex = direction === 'vender' ? r.prexBuy : r.prexSell
  return isRate(itau) && isRate(prex) ? { itau, prex } : null
}

export function itauPrexState(direction: Direction, r: ItauPrexRates): ItauPrexState {
  const rates = ratesFor(direction, r)
  if (!rates) return { kind: 'unknown' }
  // Vender gana si Prex compra más caro; comprar, si Prex vende más barato.
  const gap = direction === 'vender' ? rates.prex - rates.itau : rates.itau - rates.prex
  const gapPerThousand = Math.round(gap * 1_000)
  if (gapPerThousand <= 0) return { kind: 'worse', ...rates }
  return { kind: 'gain', gapPerThousand }
}

/** Título sin la marca (la agrega la página): con ganancia, la cifra va adentro. */
export function itauPrexTitle(direction: Direction, s: ItauPrexState): string {
  if (direction === 'comprar') {
    if (s.kind === 'gain')
      return `Comprar en Prex: ${formatUYU(s.gapPerThousand, 0)} menos por US$ 1.000`
    return 'Comprar dólares de Itaú en Prex, sin comisiones'
  }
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
  /**
   * Por US$ 1.000 con la pizarra de hoy. `net` en pesos (de más al vender, ahorrados al
   * comprar); `netUsd`, lo mismo en dólares: al vender, lo que Itaú te pediría de más para darte
   * los mismos pesos; al comprar, los dólares de más que te dan los mismos pesos.
   */
  today: { fees: number | null; net: number | null; netUsd: number | null }
  /** Los doce meses, sólo si hoy conviene y hay un monto. */
  year: (MonthlyProjection & { yearNetUsd: number }) | null
  /** Cargas tan chicas que la comisión de Prex se come la diferencia. */
  warnings: string[]
  capNotice: string | null
  /** Comprar: los pesos que lleva el monto del mes a la venta de Prex. Vender: `null`. */
  pesosPerMonth: number | null
}

const SMALL_USD_WARNING =
  'Una carga a Prex desde el banco menor a U$S 50 cuesta USD 1,97 + IVA: con montos así la comisión se come la diferencia de pizarra.'
const SMALL_UYU_WARNING =
  'Una carga a Prex desde el banco menor a $ 1.500 cuesta USD 1,97 + IVA: con montos así la comisión se come la diferencia de pizarra.'
const BUY_CAP_NOTICE =
  'Prex fija el acumulado de cargas en USD 15.000 y no aclara cómo cuenta una carga en pesos: si cargás pesos todos los meses, confirmalo con Prex.'

const EMPTY = (state: ItauPrexState): ItauPrexFigures => ({
  state,
  today: { fees: null, net: null, netUsd: null },
  year: null,
  warnings: [],
  capNotice: null,
  pesosPerMonth: null,
})

export function itauPrexFigures(
  direction: Direction,
  r: ItauPrexRates,
  monthlyUsd: number
): ItauPrexFigures {
  const state = itauPrexState(direction, r)
  const rates = ratesFor(direction, r)
  if (state.kind === 'unknown' || !rates) return EMPTY(state)
  return direction === 'vender'
    ? sellFigures(state, rates, monthlyUsd)
    : buyFigures(state, rates, monthlyUsd)
}

function sellFigures(
  state: ItauPrexState,
  { itau, prex }: { itau: number; prex: number },
  monthlyUsd: number
): ItauPrexFigures {
  const perThousand = evaluateRoute({
    amountUsd: 1_000,
    home: 'itau',
    via: 'prex',
    homeBuy: itau,
    viaBuy: prex,
    returnLeg: true,
  })
  const projection =
    state.kind === 'gain' && monthlyUsd > 0
      ? projectMonthlyRoute({ monthlyUsd, home: 'itau', via: 'prex', homeBuy: itau, viaBuy: prex })
      : null
  const year = projection ? { ...projection, yearNetUsd: projection.yearNetUyu / itau } : null
  return {
    state,
    today: {
      fees: perThousand.feesUyu,
      net: perThousand.netUyu,
      netUsd: perThousand.netUyu / itau,
    },
    year,
    warnings: monthlyUsd > 0 && monthlyUsd < PREX_SMALL_LOAD_USD ? [SMALL_USD_WARNING] : [],
    capNotice: year ? capMonthNotice(year.capMonth) : null,
    pesosPerMonth: null,
  }
}

/** Comprar US$ X: los pesos van de Itaú a Prex, se compra a la venta de Prex y vuelven dólares. */
function buyNet(amountUsd: number, itau: number, prex: number): { fees: number; net: number } {
  const pesos = amountUsd * prex
  const fees =
    transferFee({ from: 'itau', to: 'prex', currency: 'UYU', amount: pesos, usdRate: prex }).uyu +
    transferFee({ from: 'prex', to: 'itau', currency: 'USD', amount: amountUsd, usdRate: prex }).uyu
  return { fees, net: amountUsd * (itau - prex) - fees }
}

function buyFigures(
  state: ItauPrexState,
  { itau, prex }: { itau: number; prex: number },
  monthlyUsd: number
): ItauPrexFigures {
  const perThousand = buyNet(1_000, itau, prex)
  const pesosPerMonth = monthlyUsd * prex
  let year: ItauPrexFigures['year'] = null
  if (state.kind === 'gain' && monthlyUsd > 0) {
    const monthlyNet = buyNet(monthlyUsd, itau, prex).net
    const months = Array.from({ length: 12 }, (_, i) => ({
      month: i + 1,
      cumulativeUsd: monthlyUsd * (i + 1),
      cumulativeNetUyu: monthlyNet * (i + 1),
    }))
    const yearNetUyu = monthlyNet * 12
    // El acumulado de Prex está escrito en dólares: en pesos no se afirma un mes.
    year = { months, yearNetUyu, capMonth: null, yearNetUsd: yearNetUyu / prex }
  }
  return {
    state,
    today: { fees: perThousand.fees, net: perThousand.net, netUsd: perThousand.net / prex },
    year,
    warnings: monthlyUsd > 0 && pesosPerMonth < PREX_SMALL_LOAD_UYU ? [SMALL_UYU_WARNING] : [],
    capNotice: year && monthlyUsd * 12 > PREX_CUMULATIVE_CAP_USD ? BUY_CAP_NOTICE : null,
    pesosPerMonth,
  }
}
