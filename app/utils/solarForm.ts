// app/utils/solarForm.ts
// El formulario de /herramientas/calculadora-paneles-solares: qué se puede escribir, cómo pasa a la
// cuenta (`solarCalculator.ts`), cómo se completa con una factura leída y qué viaja en un enlace.
//
// QUÉ NO VIAJA. El importe de la factura y los consumos mes a mes son de una casa: no van en la URL.
// Los kWh van redondeados a la decena.
//
// MÓDULO PURO (sin Vue/Nuxt).

import {
  MAX_PANELS,
  defaultSolarInputs,
  kwhFromBill,
  readingToInputs,
  type SolarGoal,
  type SolarInputs,
  type SolarLoan,
  type SolarReadingInputs,
  type SupplyPhase,
} from './solarCalculator'
import {
  MARKET_LOAN_TEA,
  ROOF_ORIENTATIONS,
  ROOF_TILTS,
  SOLAR_DEFAULTS,
  SOLAR_DEPARTMENTS,
  type RoofOrientation,
  type SolarAssumptions,
} from './solarAssumptions'
import type { UteTariffId } from './householdBills'
import type { UteBillReading } from './uteBillReading'

/** Un campo numérico vacío es `null`: la cuenta usa entonces su valor de partida. */
type Editable<T> = { [K in keyof T]: T[K] extends number ? number | null : T[K] }

export interface SolarForm {
  consumptionBy: 'kwh' | 'pesos'
  kwhMonthly: number | null
  /** De enero a diciembre. `null` = se supone el mismo consumo todos los meses. */
  monthlyProfile: (number | null)[] | null
  billUyu: number | null
  tariff: UteTariffId
  contractedKw: number | null
  phase: SupplyPhase
  puntaPct: number | null
  vallePct: number | null
  departmentId: string
  orientation: RoofOrientation
  tiltDeg: number
  goal: SolarGoal
  panels: number | null
  panelWatts: number | null
  inverterKw: number | null
  annualGenerationKwh: number | null
  priceUsd: number | null
  priceIncludesIva: boolean
  /** `null` = la cotización de hoy. */
  usdUyu: number | null
  shiftToMidday: boolean
  selfUsePct: number | null
  withLoan: boolean
  loan: Editable<SolarLoan>
  assumptions: Editable<SolarAssumptions>
}

export type SolarFormField = keyof SolarForm

export function defaultSolarForm(): SolarForm {
  const base = defaultSolarInputs()
  return {
    consumptionBy: 'kwh',
    kwhMonthly: base.kwhMonthly,
    monthlyProfile: null,
    billUyu: null,
    tariff: base.tariff,
    contractedKw: base.contractedKw,
    phase: base.phase,
    puntaPct: base.puntaPct,
    vallePct: base.vallePct,
    departmentId: base.departmentId,
    orientation: base.orientation,
    tiltDeg: base.tiltDeg,
    goal: base.goal,
    panels: null,
    panelWatts: base.panelWatts,
    inverterKw: null,
    annualGenerationKwh: null,
    priceUsd: null,
    priceIncludesIva: true,
    usdUyu: null,
    shiftToMidday: false,
    selfUsePct: null,
    withLoan: false,
    loan: {
      financedPct: 100,
      teaPct: MARKET_LOAN_TEA.UI,
      ivaOnInterest: true,
      months: 48,
      feePct: 0,
      currency: 'UI',
    },
    assumptions: { ...SOLAR_DEFAULTS },
  }
}

const within = (value: number | null, fallback: number, min: number, max: number): number =>
  value === null || !Number.isFinite(value) ? fallback : Math.min(max, Math.max(min, value))

/** Un dato optativo: vacío o cero quiere decir «calculalo vos». */
const optional = (value: number | null, max: number): number | null =>
  value !== null && Number.isFinite(value) && value > 0 ? Math.min(max, value) : null

export const MAX_MONTHLY_KWH = 20_000

/** Lo escrito, sin huecos ni valores imposibles, como lo espera la cuenta. */
export function solarFormToInputs(form: SolarForm, usdToday: number): SolarInputs {
  const base = defaultSolarInputs()
  const a = form.assumptions
  const puntaPct = within(form.puntaPct, base.puntaPct, 0, 100)
  const inputs: SolarInputs = {
    kwhMonthly: within(form.kwhMonthly, 0, 0, MAX_MONTHLY_KWH),
    monthlyProfile: null,
    tariff: form.tariff,
    contractedKw: within(form.contractedKw, base.contractedKw, 1, 50),
    phase: form.phase,
    puntaPct,
    vallePct: within(form.vallePct, base.vallePct, 0, 100 - puntaPct),
    departmentId: form.departmentId,
    orientation: form.orientation,
    tiltDeg: form.tiltDeg,
    panelWatts: within(form.panelWatts, base.panelWatts, 100, 1000),
    shiftToMidday: form.shiftToMidday,
    selfUsePct: form.selfUsePct === null ? null : within(form.selfUsePct, 0, 0, 100),
    goal: form.goal,
    panels: optional(form.panels, MAX_PANELS),
    priceUsd: optional(form.priceUsd, 1_000_000),
    priceIncludesIva: form.priceIncludesIva,
    inverterKw: optional(form.inverterKw, 100),
    annualGenerationKwh: optional(form.annualGenerationKwh, 200_000),
    usdUyu: within(form.usdUyu, usdToday, 1, 1000),
    rules: 'actual',
    loan: form.withLoan
      ? {
          financedPct: within(form.loan.financedPct, 100, 0, 100),
          teaPct: within(form.loan.teaPct, 0, 0, 300),
          ivaOnInterest: form.loan.ivaOnInterest,
          months: Math.round(within(form.loan.months, 48, 1, 240)),
          feePct: within(form.loan.feePct, 0, 0, 50),
          currency: form.loan.currency,
        }
      : null,
    assumptions: {
      degradationPct: within(a.degradationPct, SOLAR_DEFAULTS.degradationPct, 0, 5),
      tariffGrowthPct: within(a.tariffGrowthPct, SOLAR_DEFAULTS.tariffGrowthPct, -10, 20),
      discountPct: within(a.discountPct, SOLAR_DEFAULTS.discountPct, 0, 50),
      maintenancePct: within(a.maintenancePct, SOLAR_DEFAULTS.maintenancePct, 0, 20),
      inverterYear: Math.round(within(a.inverterYear, SOLAR_DEFAULTS.inverterYear, 0, 40)),
      inverterPct: within(a.inverterPct, SOLAR_DEFAULTS.inverterPct, 0, 100),
      irpfPct: within(a.irpfPct, SOLAR_DEFAULTS.irpfPct, 0, 100),
      afterContractPct: within(a.afterContractPct, SOLAR_DEFAULTS.afterContractPct, 0, 100),
      horizonYears: Math.round(within(a.horizonYears, SOLAR_DEFAULTS.horizonYears, 5, 30)),
      inflationPct: within(a.inflationPct, SOLAR_DEFAULTS.inflationPct, 0, 50),
    },
  }
  if (form.consumptionBy === 'pesos') {
    inputs.kwhMonthly = form.billUyu ? kwhFromBill(form.billUyu, inputs) : 0
  } else if (form.monthlyProfile) {
    inputs.monthlyProfile = form.monthlyProfile.map(k => within(k, 0, 0, MAX_MONTHLY_KWH))
    inputs.kwhMonthly = average(inputs.monthlyProfile)
  }
  return inputs
}

const average = (values: readonly number[]) => values.reduce((a, b) => a + b, 0) / values.length

/** Cambiar el promedio con los doce meses cargados mueve los doce en la misma proporción. */
export function setMonthlyAverage(form: SolarForm, kwh: number | null): void {
  const profile = form.monthlyProfile
  if (profile && kwh !== null) {
    const current = average(profile.map(k => k ?? 0))
    form.monthlyProfile = profile.map(k =>
      current > 0 ? Math.round(((k ?? 0) * kwh) / current) : kwh
    )
  }
  form.kwhMonthly = kwh
}

export interface AppliedReading {
  /** Los campos que salieron de la factura. */
  fields: SolarFormField[]
  consumptionFrom: SolarReadingInputs['consumptionFrom']
}

/** Vuelca una factura leída en el formulario. Lo que la factura no trae queda como estaba. */
export function applyReadingToForm(form: SolarForm, reading: UteBillReading): AppliedReading {
  const { values, consumptionFrom } = readingToInputs(reading)
  if (consumptionFrom) {
    form.consumptionBy = 'kwh'
    form.monthlyProfile = null
  }
  const { monthlyProfile, ...rest } = values
  Object.assign(form, rest, monthlyProfile ? { monthlyProfile: [...monthlyProfile] } : {})
  return { fields: Object.keys(values) as SolarFormField[], consumptionFrom }
}

// ---------------------------------------------------------------------------
// El enlace para compartir
// ---------------------------------------------------------------------------

interface QueryField {
  key: string
  read: (form: SolarForm) => string
  /** Devuelve `false` si el valor no sirve: se ignora y queda el de partida. */
  write: (form: SolarForm, raw: string) => void
}

const numberField = (
  key: string,
  read: (form: SolarForm) => number | null,
  write: (form: SolarForm, value: number) => void,
  min: number,
  max: number
): QueryField => ({
  key,
  read: form => String(read(form) ?? ''),
  write: (form, raw) => {
    const value = Number(raw)
    if (raw.trim() && Number.isFinite(value) && value >= min && value <= max) write(form, value)
  },
})

const choiceField = <T extends string>(
  key: string,
  options: readonly T[],
  read: (form: SolarForm) => T,
  write: (form: SolarForm, value: T) => void
): QueryField => ({
  key,
  read,
  write: (form, raw) => {
    if ((options as readonly string[]).includes(raw)) write(form, raw as T)
  },
})

const flagField = (
  key: string,
  read: (form: SolarForm) => boolean,
  write: (form: SolarForm, value: boolean) => void
): QueryField =>
  choiceField(
    key,
    ['si', 'no'] as const,
    form => (read(form) ? 'si' : 'no'),
    (form, value) => write(form, value === 'si')
  )

const assumptionField = (key: string, id: keyof SolarAssumptions, min: number, max: number) =>
  numberField(
    key,
    form => form.assumptions[id],
    (form, value) => {
      form.assumptions[id] = value
    },
    min,
    max
  )

const QUERY_FIELDS: readonly QueryField[] = [
  choiceField(
    'tarifa',
    ['simple', 'doble', 'triple'] as const,
    f => f.tariff,
    (f, v) => (f.tariff = v)
  ),
  numberField(
    'potencia',
    f => f.contractedKw,
    (f, v) => (f.contractedKw = v),
    1,
    50
  ),
  choiceField(
    'fase',
    ['mono', 'tri'] as const,
    f => f.phase,
    (f, v) => (f.phase = v)
  ),
  numberField(
    'punta',
    f => f.puntaPct,
    (f, v) => (f.puntaPct = v),
    0,
    100
  ),
  numberField(
    'valle',
    f => f.vallePct,
    (f, v) => (f.vallePct = v),
    0,
    100
  ),
  choiceField(
    'departamento',
    SOLAR_DEPARTMENTS.map(d => d.id),
    f => f.departmentId,
    (f, v) => (f.departmentId = v)
  ),
  choiceField(
    'techo',
    ROOF_ORIENTATIONS.map(o => o.id),
    f => f.orientation,
    (f, v) => (f.orientation = v)
  ),
  choiceField(
    'inclinacion',
    ROOF_TILTS.map(String),
    f => String(f.tiltDeg),
    (f, v) => (f.tiltDeg = Number(v))
  ),
  choiceField(
    'busco',
    ['ahorro', 'gastar-menos', 'cubrir', 'potencia-actual'] as const,
    f => f.goal,
    (f, v) => (f.goal = v)
  ),
  numberField(
    'paneles',
    f => f.panels,
    (f, v) => (f.panels = v),
    1,
    MAX_PANELS
  ),
  numberField(
    'watts',
    f => f.panelWatts,
    (f, v) => (f.panelWatts = v),
    100,
    1000
  ),
  numberField(
    'inversor',
    f => f.inverterKw,
    (f, v) => (f.inverterKw = v),
    0.1,
    100
  ),
  numberField(
    'genera',
    f => f.annualGenerationKwh,
    (f, v) => (f.annualGenerationKwh = v),
    1,
    200_000
  ),
  numberField(
    'precio',
    f => f.priceUsd,
    (f, v) => (f.priceUsd = v),
    1,
    1_000_000
  ),
  flagField(
    'iva',
    f => f.priceIncludesIva,
    (f, v) => (f.priceIncludesIva = v)
  ),
  numberField(
    'dolar',
    f => f.usdUyu,
    (f, v) => (f.usdUyu = v),
    1,
    1000
  ),
  flagField(
    'mediodia',
    f => f.shiftToMidday,
    (f, v) => (f.shiftToMidday = v)
  ),
  numberField(
    'autoconsumo',
    f => f.selfUsePct,
    (f, v) => (f.selfUsePct = v),
    0,
    100
  ),
  flagField(
    'prestamo',
    f => f.withLoan,
    (f, v) => (f.withLoan = v)
  ),
  numberField(
    'financia',
    f => f.loan.financedPct,
    (f, v) => (f.loan.financedPct = v),
    0,
    100
  ),
  numberField(
    'cuotas',
    f => f.loan.months,
    (f, v) => (f.loan.months = v),
    1,
    240
  ),
  numberField(
    'tasa',
    f => f.loan.teaPct,
    (f, v) => (f.loan.teaPct = v),
    0,
    300
  ),
  flagField(
    'ivaint',
    f => f.loan.ivaOnInterest,
    (f, v) => (f.loan.ivaOnInterest = v)
  ),
  numberField(
    'comision',
    f => f.loan.feePct,
    (f, v) => (f.loan.feePct = v),
    0,
    50
  ),
  choiceField(
    'moneda',
    ['UI', 'USD', 'UYU'] as const,
    f => f.loan.currency,
    (f, v) => (f.loan.currency = v)
  ),
  assumptionField('desgaste', 'degradationPct', 0, 5),
  assumptionField('suba', 'tariffGrowthPct', -10, 20),
  assumptionField('mantenimiento', 'maintenancePct', 0, 20),
  assumptionField('inversoranio', 'inverterYear', 0, 40),
  assumptionField('inversorpct', 'inverterPct', 0, 100),
  assumptionField('irpf', 'irpfPct', 0, 100),
  assumptionField('despues', 'afterContractPct', 0, 100),
]

/** Lo que cambió respecto del valor de partida, más los kWh redondeados a la decena. */
export function solarFormToQuery(form: SolarForm, kwhMonthly: number): Record<string, string> {
  const base = defaultSolarForm()
  const query: Record<string, string> = {}
  if (kwhMonthly > 0) query.kwh = String(Math.max(10, Math.round(kwhMonthly / 10) * 10))
  for (const field of QUERY_FIELDS) {
    const value = field.read(form)
    if (value !== '' && value !== field.read(base)) query[field.key] = value
  }
  return query
}

/** El formulario de un enlace. Un parámetro desconocido o fuera de rango se ignora. */
export function solarFormFromQuery(query: Record<string, unknown>): SolarForm {
  const form = defaultSolarForm()
  const kwh = Number(query.kwh)
  if (typeof query.kwh === 'string' && kwh > 0 && kwh <= MAX_MONTHLY_KWH) form.kwhMonthly = kwh
  for (const field of QUERY_FIELDS) {
    const raw = query[field.key]
    if (typeof raw === 'string') field.write(form, raw)
  }
  return form
}

/** Si la dirección trae algún dato de la calculadora (y no sólo un `utm_`). */
export const hasSolarQuery = (query: Record<string, unknown>): boolean =>
  'kwh' in query || QUERY_FIELDS.some(field => field.key in query)
