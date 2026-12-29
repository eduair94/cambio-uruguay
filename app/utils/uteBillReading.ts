// Lo que se toma de una factura de UTE para la calculadora solar, y nada más: ni nombre, ni
// dirección, ni número de cuenta, ni documento. PURO (sin Vue ni Nuxt).
//
// `sanitizeUteBillReading` es la lista de permitidos: por ahí pasa todo lo que lee el backend (del
// texto del PDF o de Claude) y todo lo que se escribe a mano. Sólo salen números dentro de rango,
// fechas, meses y una de tres tarifas; un texto libre no tiene por dónde salir. El backend usa la
// misma función en `classes/utebill/reading.ts`: las dos copias las compara
// `tests/unit/uteBillReadingParity.test.ts`.
import {
  checkUteDiscount,
  estimateUteBill,
  TARIFFS_EFFECTIVE_FROM,
  uteTariff,
  UTE_DISCOUNT_RATE,
} from './householdBills'

export interface UteBillReading {
  tariff: 'simple' | 'doble' | 'triple' | null
  contractedKw: number | null
  /** AAAA-MM-DD. */
  periodFrom: string | null
  /** AAAA-MM-DD. */
  periodTo: string | null
  kwhTotal: number | null
  /** Lo cobrado a precio de punta: la punta de los días hábiles. */
  kwhPeak: number | null
  /** «Llano» en la Triple, «fuera de punta» en la Doble. Suma la punta de sábados, domingos y
   *  feriados, que el medidor cuenta como punta y UTE cobra a este precio. */
  kwhFlat: number | null
  kwhValley: number | null
  /** Los cargos del mes, sin deuda anterior. */
  totalUyu: number | null
  /** El gráfico de consumos anteriores. `month` = AAAA-MM. */
  monthlyKwh: { month: string; kwh: number }[]
}

// ── Lista de permitidos (copia en classes/utebill/reading.ts) ─────────────────────────────────

export const UTE_BILL_MAX = Object.freeze({ kw: 50, kwh: 30_000, uyu: 1_000_000, months: 24 })

export const emptyUteBillReading = (): UteBillReading => ({
  tariff: null,
  contractedKw: null,
  periodFrom: null,
  periodTo: null,
  kwhTotal: null,
  kwhPeak: null,
  kwhFlat: null,
  kwhValley: null,
  totalUyu: null,
  monthlyKwh: [],
})

const DAY_MS = 86_400_000

const amount = (value: unknown, max: number, min = 0): number | null =>
  typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max
    ? Math.round(value * 100) / 100
    : null

/** Un día que existe, entre 2010 y 2099. */
const day = (value: unknown): string | null => {
  if (typeof value !== 'string' || !/^20[1-9]\d-\d{2}-\d{2}$/.test(value)) return null
  const at = new Date(`${value}T00:00:00Z`)
  return Number.isNaN(at.getTime()) || at.toISOString().slice(0, 10) !== value ? null : value
}

/** Una lectura con las diez claves del contrato y ninguna otra; lo que no sirve queda en `null`. */
export function sanitizeUteBillReading(input: unknown): UteBillReading {
  const raw = (input && typeof input === 'object' ? input : {}) as Record<string, unknown>
  const tariff =
    raw.tariff === 'simple' || raw.tariff === 'doble' || raw.tariff === 'triple' ? raw.tariff : null
  let periodFrom = day(raw.periodFrom)
  let periodTo = day(raw.periodTo)
  if (periodFrom && periodTo && Date.parse(periodTo) - Date.parse(periodFrom) < DAY_MS) {
    periodFrom = null
    periodTo = null
  }
  const months = new Map<string, number>()
  for (const row of Array.isArray(raw.monthlyKwh) ? raw.monthlyKwh.slice(0, 100) : []) {
    const month = (row as { month?: unknown } | null)?.month
    const kwh = amount((row as { kwh?: unknown } | null)?.kwh, UTE_BILL_MAX.kwh)
    if (typeof month === 'string' && /^20[1-9]\d-(?:0[1-9]|1[0-2])$/.test(month) && kwh !== null)
      months.set(month, kwh)
  }
  const banded = tariff !== 'simple'
  return {
    tariff,
    contractedKw: amount(raw.contractedKw, UTE_BILL_MAX.kw, 0.5),
    periodFrom,
    periodTo,
    kwhTotal: amount(raw.kwhTotal, UTE_BILL_MAX.kwh),
    // La Simple no tiene franjas y la Doble no tiene valle.
    kwhPeak: banded ? amount(raw.kwhPeak, UTE_BILL_MAX.kwh) : null,
    kwhFlat: banded ? amount(raw.kwhFlat, UTE_BILL_MAX.kwh) : null,
    kwhValley: banded && tariff !== 'doble' ? amount(raw.kwhValley, UTE_BILL_MAX.kwh) : null,
    totalUyu: amount(raw.totalUyu, UTE_BILL_MAX.uyu),
    monthlyKwh: [...months]
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .slice(-UTE_BILL_MAX.months)
      .map(([month, kwh]) => ({ month, kwh })),
  }
}

// ── Qué campos conviene revisar ──────────────────────────────────────────────────────────────

export type UteBillField = keyof UteBillReading
export type UteBillDoubtReason =
  /** Las franjas no suman el total. */
  | 'bands-sum'
  /** Falta una franja que la tarifa tiene. */
  | 'missing-band'
  /** La potencia no habilita esa tarifa. */
  | 'tariff-power'
  /** El período no es de un mes. */
  | 'period-length'
  /** El importe no sale de la tarifa, la potencia y el consumo. */
  | 'amount'
  /** El último mes del gráfico no es el consumo facturado. */
  | 'history'

export interface UteBillDoubt {
  field: UteBillField
  reason: UteBillDoubtReason
}

export type UteBillBand = 'kwhPeak' | 'kwhFlat' | 'kwhValley'

/** Las franjas que factura una tarifa. */
export const uteBillBands = (tariff: UteBillReading['tariff']): UteBillBand[] =>
  tariff === 'triple'
    ? ['kwhPeak', 'kwhFlat', 'kwhValley']
    : tariff === 'doble'
      ? ['kwhPeak', 'kwhFlat']
      : []

/** La suma de las franjas de la tarifa, o `null` si no tiene o falta alguna. */
export function uteBillBandSum(reading: UteBillReading): number | null {
  const values = uteBillBands(reading.tariff).map(band => reading[band])
  if (!values.length || values.includes(null)) return null
  return Math.round((values as number[]).reduce((sum, kwh) => sum + kwh, 0) * 100) / 100
}

export function uteBillDays(reading: UteBillReading): number | null {
  if (!reading.periodFrom || !reading.periodTo) return null
  return Math.round((Date.parse(reading.periodTo) - Date.parse(reading.periodFrom)) / DAY_MS)
}

/** Los doce meses que muestra el gráfico de una factura, el último el de `lastDay` (AAAA-MM-DD). */
export function uteBillMonths(lastDay: string): string[] {
  const [year, month] = lastDay.split('-').map(Number) as [number, number]
  return Array.from({ length: 12 }, (_item, i) =>
    new Date(Date.UTC(year, month - 12 + i, 1)).toISOString().slice(0, 7)
  )
}

/**
 * Lo que saldría esa factura con las tarifas vigentes, para comparar con el importe leído. Se
 * calcula por mes y se lleva al período. `null` si falta un dato.
 */
export function expectedUteBillTotal(reading: UteBillReading): number | null {
  const { tariff, contractedKw, kwhTotal } = reading
  if (!tariff || contractedKw === null || kwhTotal === null) return null
  if (tariff !== 'simple' && uteBillBandSum(reading) === null) return null
  const months = Math.max(1, Math.round((uteBillDays(reading) ?? 30) / 30.4))
  const share = (kwh: number | null) => (kwhTotal > 0 ? ((kwh ?? 0) / kwhTotal) * 100 : 0)
  const bill = estimateUteBill(tariff, {
    kwh: kwhTotal / months,
    potenciaKw: contractedKw,
    puntaPct: share(reading.kwhPeak),
    vallePct: share(reading.kwhValley),
  })
  return Math.round(bill.total * months * 100) / 100
}

/** Cuánto puede apartarse el importe: energía reactiva, redondeo, tasas y cobros de terceros. */
const AMOUNT_TOLERANCE = 0.13
/** Cuánto se movieron las tarifas por año, con margen (3 % en 2025, 4 % en 2026, 4,6 % en 2027). */
const YEARLY_TARIFF_MOVE = 0.08

function amountLooksRight(reading: UteBillReading): boolean {
  const expected = expectedUteBillTotal(reading)
  if (expected === null || reading.totalUyu === null || expected <= 0) return true
  const ratio = reading.totalUyu / expected
  // Las tarifas del módulo rigen desde una fecha: una factura anterior sale menos, una posterior, más.
  const years = reading.periodTo
    ? (Date.parse(reading.periodTo) - Date.parse(TARIFFS_EFFECTIVE_FROM)) / (365 * DAY_MS)
    : 0
  const low = (1 - AMOUNT_TOLERANCE) * (1 - YEARLY_TARIFF_MOVE) ** Math.max(0, -years)
  const high = (1 + AMOUNT_TOLERANCE) * (1 + YEARLY_TARIFF_MOVE) ** Math.max(0, years - 1)
  if (ratio >= low && ratio <= high) return true
  // La bonificación del 40 % de jubilados y estudiantes.
  const discounted = checkUteDiscount({
    kwh: reading.kwhTotal ?? 0,
    potenciaKw: reading.contractedKw ?? 0,
  }).eligible
  const rate = 1 - UTE_DISCOUNT_RATE
  return discounted && ratio >= low * rate && ratio <= high * rate
}

/** Los campos leídos que no cierran entre sí. Un campo que falta no es una duda: está en `null`. */
export function checkUteBillReading(reading: UteBillReading): UteBillDoubt[] {
  const doubts: UteBillDoubt[] = []
  const bands = uteBillBands(reading.tariff)
  const sum = uteBillBandSum(reading)
  if (sum === null) {
    if (reading.kwhTotal !== null || bands.some(band => reading[band] !== null))
      for (const band of bands)
        if (reading[band] === null) doubts.push({ field: band, reason: 'missing-band' })
  } else if (
    reading.kwhTotal !== null &&
    Math.abs(sum - reading.kwhTotal) > Math.max(2, reading.kwhTotal * 0.01)
  ) {
    for (const field of ['kwhTotal', ...bands] as const) doubts.push({ field, reason: 'bands-sum' })
  }
  if (reading.tariff && reading.contractedKw !== null) {
    const { min, max } = uteTariff(reading.tariff).potenciaRange
    if (reading.contractedKw < min || reading.contractedKw > max)
      doubts.push({ field: 'contractedKw', reason: 'tariff-power' })
  }
  const days = uteBillDays(reading)
  if (days !== null && (days < 25 || days > 36))
    doubts.push({ field: 'periodTo', reason: 'period-length' })
  if (!amountLooksRight(reading)) doubts.push({ field: 'totalUyu', reason: 'amount' })
  const last = reading.monthlyKwh.at(-1)
  if (
    last &&
    reading.kwhTotal !== null &&
    last.month === reading.periodTo?.slice(0, 7) &&
    Math.abs(last.kwh - reading.kwhTotal) > Math.max(10, reading.kwhTotal * 0.1)
  )
    doubts.push({ field: 'monthlyKwh', reason: 'history' })
  return doubts
}

/** Lo que se necesita de toda factura. El historial suma, pero no siempre está. */
export function missingUteBillFields(reading: UteBillReading): UteBillField[] {
  const needed: UteBillField[] = [
    'tariff',
    'contractedKw',
    'periodFrom',
    'periodTo',
    'kwhTotal',
    ...uteBillBands(reading.tariff),
    'totalUyu',
  ]
  return needed.filter(field => reading[field] === null)
}

/** `complete`: todo leído y sin dudas. `empty`: nada que sirva para calcular. */
export function uteBillReadingState(reading: UteBillReading): 'complete' | 'partial' | 'empty' {
  const missing = missingUteBillFields(reading)
  if (!missing.length && !checkUteBillReading(reading).length) return 'complete'
  const nothing =
    reading.kwhTotal === null &&
    reading.contractedKw === null &&
    reading.totalUyu === null &&
    reading.kwhPeak === null &&
    reading.kwhFlat === null &&
    reading.kwhValley === null
  return nothing ? 'empty' : 'partial'
}
