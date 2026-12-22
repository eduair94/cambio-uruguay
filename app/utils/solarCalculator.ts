// app/utils/solarCalculator.ts
// La cuenta de /herramientas/calculadora-paneles-solares: si conviene poner paneles conectados a la
// red de UTE en una casa, de qué tamaño, cuánto se ahorra y en cuántos años se recupera.
//
// LA IDEA CENTRAL. En Uruguay la microgeneración no compensa kWh contra kWh: UTE compra en pesos lo
// que la casa no usa (Decreto 173/010). Entonces un kWh del panel vale dos cosas distintas:
//   - usado en el momento, evita comprarlo: vale la tarifa de su franja MÁS el IVA;
//   - entregado a la red, se cobra a la tarifa SIN IVA y con retención de impuestos.
// Por eso el ahorro es la factura de antes menos la de después, más lo que paga UTE, y no
// «generación por precio del kWh».
//
// LO QUE NO SE REPITE ACÁ: los precios y el armado de la factura son de `householdBills.ts`; la
// cuota y la tasa mensual, de `loanSimulator.ts`; los datos de generación, precios y reglas, de
// `solarAssumptions.ts`.
//
// EN QUÉ PLATA ESTÁ. Pesos de hoy: la suba de tarifa y la tasa de descuento son por encima de la
// inflación. Una cuota en UI o en dólares se toma constante en pesos de hoy; una fija en pesos se
// achica con la inflación.
//
// MÓDULO PURO (sin Vue/Nuxt): lo importan la página, el lector de facturas y los tests.

import {
  UTE_IVA_RATE,
  estimateUteBill,
  splitBands,
  uteTariff,
  type UteTariffId,
} from './householdBills'
import { frenchInstallment, monthlyRateFromTea } from './loanSimulator'
import {
  PANEL_USD_PER_WATT,
  ROOF_TILTS,
  ROOF_YIELD,
  SELF_USE_CURVE,
  SOLAR_DEFAULTS,
  SOLAR_DEPARTMENTS,
  SOLAR_PRICE_POINTS,
  SOLAR_PRICE_SPREAD,
  SOLAR_PRICE_WHAT_IF,
  SOLAR_RULES,
  SPOT_USD_PER_MWH,
  type RoofOrientation,
  type SolarAssumptions,
  type SolarDepartment,
} from './solarAssumptions'
import type { UteBillReading } from './uteBillReading'

export const MONTHS_PER_YEAR = 12

// ---------------------------------------------------------------------------
// Entradas
// ---------------------------------------------------------------------------

/**
 * - `ahorro`: el tamaño que deja más plata al final, contando la potencia extra si hace falta.
 * - `gastar-menos`: el sistema más barato que se recupera.
 * - `cubrir`: generar lo mismo que consumís, el máximo que admite UTE.
 * - `potencia-actual`: el que más deja sin subir la potencia contratada.
 */
export type SolarGoal = 'ahorro' | 'gastar-menos' | 'cubrir' | 'potencia-actual'

export type SupplyPhase = 'mono' | 'tri'

/** `actual`: Decreto 173/010. `reforma-2027`: lo que cuenta la prensa; no hay decreto. */
export type SolarRuleSet = 'actual' | 'reforma-2027'

export interface SolarLoan {
  /** Parte del precio que se financia, en %. */
  financedPct: number
  /** Tasa efectiva anual, en %. 0 es válido. */
  teaPct: number
  /** Si el IVA va aparte sobre los intereses. */
  ivaOnInterest: boolean
  months: number
  /** Comisión sobre lo financiado, en %, que se suma al capital. */
  feePct: number
  /** Una cuota fija en pesos pierde valor con la inflación; una en UI o en dólares, no. */
  currency: 'UYU' | 'UI' | 'USD'
}

export interface SolarInputs {
  /** Consumo de un mes promedio, en kWh. */
  kwhMonthly: number
  /** Los doce meses, de enero a diciembre. Si está, manda sobre `kwhMonthly`. */
  monthlyProfile: readonly number[] | null
  tariff: UteTariffId
  contractedKw: number
  phase: SupplyPhase
  /** Parte del consumo en la punta y en el valle, en %. Ver `UteBillInput`. */
  puntaPct: number
  vallePct: number
  departmentId: string
  orientation: RoofOrientation
  tiltDeg: number
  panelWatts: number
  /** ¿Se puede pasar consumo (calefón, lavarropas, bomba) a las horas de sol? */
  shiftToMidday: boolean
  /** Autoconsumo a mano, en % de lo generado. `null` = lo estima `SELF_USE_CURVE`. */
  selfUsePct: number | null
  goal: SolarGoal
  /** Cantidad de paneles a mano. `null` = la elige la cuenta según `goal`. */
  panels: number | null
  /** Precio del presupuesto, en dólares. `null` = el estimado con precios publicados. */
  priceUsd: number | null
  priceIncludesIva: boolean
  /** Potencia del inversor del presupuesto. `null` = igual a la de los paneles. */
  inverterKw: number | null
  /** Generación anual que promete el presupuesto. `null` = PVGIS. */
  annualGenerationKwh: number | null
  usdUyu: number
  rules: SolarRuleSet
  /** `null` = al contado. */
  loan: SolarLoan | null
  assumptions: SolarAssumptions
}

/** Un hogar cualquiera: lo que la página muestra antes de tocar nada. No es una cifra publicada. */
export function defaultSolarInputs(over: Partial<SolarInputs> = {}): SolarInputs {
  return {
    kwhMonthly: 350,
    monthlyProfile: null,
    tariff: 'simple',
    contractedKw: 4.6,
    phase: 'mono',
    puntaPct: 20,
    vallePct: 15,
    departmentId: 'montevideo',
    orientation: 'N',
    tiltDeg: 30,
    panelWatts: 590,
    shiftToMidday: false,
    selfUsePct: null,
    goal: 'ahorro',
    panels: null,
    priceUsd: null,
    priceIncludesIva: true,
    inverterKw: null,
    annualGenerationKwh: null,
    usdUyu: 41.5,
    rules: 'actual',
    loan: null,
    assumptions: { ...SOLAR_DEFAULTS },
    ...over,
  }
}

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n))
const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

/** Los doce consumos, de enero a diciembre. Sin historial, el mismo todos los meses. */
export function monthlyConsumption(
  input: Pick<SolarInputs, 'kwhMonthly' | 'monthlyProfile'>
): number[] {
  const profile = input.monthlyProfile
  if (profile && profile.length === MONTHS_PER_YEAR) return profile.map(k => Math.max(0, k || 0))
  return Array.from({ length: MONTHS_PER_YEAR }, () => Math.max(0, input.kwhMonthly || 0))
}

/** Los kWh de un mes a partir de lo que se paga. Invierte la misma factura que arma el sitio. */
export function kwhFromBill(
  billUyu: number,
  input: Pick<SolarInputs, 'tariff' | 'contractedKw' | 'puntaPct' | 'vallePct'>
): number {
  const billOf = (kwh: number) =>
    estimateUteBill(input.tariff, {
      kwh,
      potenciaKw: input.contractedKw,
      puntaPct: input.puntaPct,
      vallePct: input.vallePct,
    }).total
  if (!(billUyu > billOf(0))) return 0
  let low = 0
  let high = 20_000
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2
    if (billOf(mid) < billUyu) low = mid
    else high = mid
  }
  return Math.round(high)
}

// ---------------------------------------------------------------------------
// Generación
// ---------------------------------------------------------------------------

export function solarDepartment(id: string): SolarDepartment {
  return (
    SOLAR_DEPARTMENTS.find(d => d.id === id) ??
    (SOLAR_DEPARTMENTS.find(d => d.id === 'montevideo') as SolarDepartment)
  )
}

/** Cuánto rinde ese techo frente al mejor caso (norte, 30°). Interpola entre inclinaciones. */
export function roofFactor(orientation: RoofOrientation, tiltDeg: number): number {
  const row = ROOF_YIELD[orientation]
  const best = Math.max(...ROOF_YIELD.N)
  const tilt = clamp(tiltDeg || 0, ROOF_TILTS[0], ROOF_TILTS[ROOF_TILTS.length - 1]!)
  const upper = Math.max(
    1,
    ROOF_TILTS.findIndex(t => t >= tilt)
  )
  const from = ROOF_TILTS[upper - 1]!
  const to = ROOF_TILTS[upper]!
  const mix = (tilt - from) / (to - from)
  return (row[upper - 1]! + (row[upper]! - row[upper - 1]!) * mix) / best
}

/** kWh por kWp de cada mes para ese departamento y ese techo. */
export function monthlyYield(
  input: Pick<SolarInputs, 'departmentId' | 'orientation' | 'tiltDeg'>
): number[] {
  const factor = roofFactor(input.orientation, input.tiltDeg)
  return solarDepartment(input.departmentId).monthlyYield.map(y => y * factor)
}

export const systemKwp = (panels: number, panelWatts: number): number =>
  (Math.max(0, panels) * Math.max(0, panelWatts)) / 1000

/** Generación del primer año, mes a mes. La del presupuesto se reparte con el perfil del lugar. */
export function monthlyGeneration(input: SolarInputs, panels: number): number[] {
  const yields = monthlyYield(input)
  const annualYield = sum(yields)
  const annual = input.annualGenerationKwh ?? systemKwp(panels, input.panelWatts) * annualYield
  return yields.map(y => (annual * y) / annualYield)
}

/**
 * Los paneles que entran sin generar más de lo que se consume en el año, que es la condición de UTE
 * para habilitar. Cero cuando ni un panel entra.
 */
export function maxPanelsByConsumption(input: SolarInputs): number {
  const perPanel = systemKwp(1, input.panelWatts) * sum(monthlyYield(input))
  return perPanel > 0 ? Math.floor(sum(monthlyConsumption(input)) / perPanel) : 0
}

/** Parte de lo generado que la casa usa en el momento (0 a 1), según generación / consumo. */
export function selfUseShare(ratio: number, shifted: boolean): number {
  const key = shifted ? 'shifted' : 'usual'
  const last = SELF_USE_CURVE[SELF_USE_CURVE.length - 1]!
  // Con más generación que consumo, lo que se usa en el momento ya casi no crece.
  if (ratio >= last.ratio) return (last[key] * last.ratio) / ratio
  const upper = Math.max(
    1,
    SELF_USE_CURVE.findIndex(p => p.ratio >= Math.max(0, ratio))
  )
  const a = SELF_USE_CURVE[upper - 1]!
  const b = SELF_USE_CURVE[upper]!
  return a[key] + ((b[key] - a[key]) * (Math.max(0, ratio) - a.ratio)) / (b.ratio - a.ratio)
}

/** Tope propio: de noche no hay sol, así que no se atribuye al panel más del 60 % del consumo. */
export const MAX_SHARE_OF_CONSUMPTION = 0.6

// ---------------------------------------------------------------------------
// Potencia y corriente
// ---------------------------------------------------------------------------

/**
 * La potencia que se compara con la contratada. El Decreto 173/010 habla de la potencia pico de los
 * paneles; el Reglamento de Baja Tensión de UTE toma la menor entre los paneles y el inversor. Sin
 * el dato del inversor se usa la de los paneles, que es la lectura más exigente.
 */
export function nominalKw(kwp: number, inverterKw: number | null): number {
  return inverterKw && inverterKw > 0 ? Math.min(kwp, inverterKw) : kwp
}

/**
 * Hasta cuántos kW se llega con 16 A por fase. En trifásico depende de la red del barrio: 6,4 kW en
 * la de 230 V sin neutro y 11,1 kW en la de 400 V.
 */
export function currentLimitKw(phase: SupplyPhase): { min: number; max: number } {
  const single = (SOLAR_RULES.maxAmps * SOLAR_RULES.volts) / 1000
  return phase === 'mono'
    ? { min: single, max: single }
    : { min: single * Math.sqrt(3), max: single * 3 }
}

// ---------------------------------------------------------------------------
// Precio
// ---------------------------------------------------------------------------

/** Recta de mínimos cuadrados sobre los precios publicados: un costo fijo más tanto por kWp. */
export const SOLAR_PRICE_FIT: Readonly<{ fixedUsd: number; usdPerKwp: number; minKwp: number }> =
  (() => {
    const n = SOLAR_PRICE_POINTS.length
    const meanX = sum(SOLAR_PRICE_POINTS.map(p => p.kwp)) / n
    const meanY = sum(SOLAR_PRICE_POINTS.map(p => p.usd)) / n
    const usdPerKwp =
      sum(SOLAR_PRICE_POINTS.map(p => (p.kwp - meanX) * (p.usd - meanY))) /
      sum(SOLAR_PRICE_POINTS.map(p => (p.kwp - meanX) ** 2))
    return Object.freeze({
      usdPerKwp,
      fixedUsd: meanY - usdPerKwp * meanX,
      minKwp: Math.min(...SOLAR_PRICE_POINTS.map(p => p.kwp)),
    })
  })()

export interface SolarPriceRange {
  low: number
  mid: number
  high: number
  /** El sistema es más chico que cualquiera con precio publicado: se usa el del más chico. */
  belowPublished: boolean
}

const toHundreds = (n: number) => Math.round(n / 100) * 100

/**
 * Lo que costaría instalado, con IVA. Por debajo del sistema más chico con precio publicado (3 kWp)
 * no se sigue bajando: el viaje, la firma y el trámite cuestan lo mismo para dos paneles.
 */
export function estimatePriceUsd(kwp: number): SolarPriceRange {
  const priced = Math.max(kwp, SOLAR_PRICE_FIT.minKwp)
  const mid = SOLAR_PRICE_FIT.fixedUsd + SOLAR_PRICE_FIT.usdPerKwp * priced
  return {
    low: toHundreds(mid * SOLAR_PRICE_SPREAD.low),
    mid: toHundreds(mid),
    high: toHundreds(mid * SOLAR_PRICE_SPREAD.high),
    belowPublished: kwp < SOLAR_PRICE_FIT.minKwp,
  }
}

/** Suma el IVA a un precio «más IVA». Los paneles están exentos; el resto paga la tasa básica. */
export function addIvaExceptPanels(priceUsd: number, kwp: number): number {
  const panelsUsd = Math.min(priceUsd, kwp * 1000 * PANEL_USD_PER_WATT)
  return priceUsd + (priceUsd - panelsUsd) * UTE_IVA_RATE
}

// ---------------------------------------------------------------------------
// Un año de factura con y sin paneles
// ---------------------------------------------------------------------------

export interface SolarMonth {
  consumption: number
  generation: number
  /** Generado y usado en el momento. */
  selfUsed: number
  /** Generado y entregado a la red. */
  exported: number
  /** Comprado a UTE. */
  imported: number
}

export interface SolarYear {
  months: SolarMonth[]
  consumption: number
  generation: number
  selfUsed: number
  exported: number
  imported: number
  /** Lo entregado que UTE paga: nunca más que lo comprado en el año. */
  paidExport: number
  /** Lo entregado por encima de ese tope, que no deja nada. */
  excessExport: number
  billBefore: number
  /** Factura con los paneles, antes de descontar lo que paga UTE. */
  billAfter: number
  /** Lo que paga UTE por la energía, ya sin la retención. */
  exportCredit: number
  /** `billBefore − billAfter + exportCredit`. */
  saving: number
}

export interface YearConditions {
  /** Rendimiento de los paneles frente al primer año (1 = nuevos). */
  output: number
  /** Precio de la energía frente al de hoy. */
  price: number
  /** Parte del precio de venta que se cobra (1 = completo). */
  exportShare: number
}

const FIRST_YEAR: YearConditions = { output: 1, price: 1, exportShare: 1 }

/**
 * Lo que UTE paga por kWh entregado, en pesos y sin IVA. Los paneles producen de día, o sea en el
 * «fuera de punta» de la Doble y en el «llano» de la Triple. En la Simple, el primer escalón se paga
 * al precio del segundo (Decreto 173/010, art. 5); cómo se aplica el de más de 600 kWh no está
 * publicado, así que se usa el segundo para todo.
 */
export function exportPriceUyu(tariff: UteTariffId, rules: SolarRuleSet, usdUyu: number): number {
  if (rules === 'reforma-2027') return (SPOT_USD_PER_MWH / 1000) * usdUyu
  const t = uteTariff(tariff)
  return t.bands ? t.bands.llano : t.brackets![1]!.pricePerKwh
}

/**
 * Un año completo para un sistema dado. La energía usada en el momento sale de la franja de día; la
 * factura de antes y la de después las arma `estimateUteBill`, así que los escalones de la Simple,
 * el IVA y el cargo fijo quedan bien sin repetir ninguna regla.
 */
export function simulateSolarYear(
  input: SolarInputs,
  panels: number,
  at: YearConditions = FIRST_YEAR
): SolarYear {
  const consumption = monthlyConsumption(input)
  const generation = monthlyGeneration(input, panels).map(g => g * at.output)
  const annualConsumption = sum(consumption)
  const share =
    input.selfUsePct === null
      ? selfUseShare(
          annualConsumption > 0 ? sum(generation) / annualConsumption : 1,
          input.shiftToMidday
        )
      : clamp(input.selfUsePct, 0, 100) / 100

  const hasValle = uteTariff(input.tariff).bands?.valle !== undefined
  const newPotenciaKw = requiredContractedKw(input, panels)

  let billBefore = 0
  let billAfter = 0
  const months = consumption.map((kwh, i): SolarMonth => {
    const base = { potenciaKw: input.contractedKw, puntaPct: input.puntaPct }
    const bands = splitBands({ ...base, kwh, vallePct: input.vallePct }, hasValle)
    const daytime = input.tariff === 'simple' ? kwh : bands.llano
    const selfUsed = Math.min(
      generation[i]! * share,
      generation[i]!,
      daytime,
      kwh * MAX_SHARE_OF_CONSUMPTION
    )
    const imported = kwh - selfUsed
    const pct = (part: number) => (imported > 0 ? (part / imported) * 100 : 0)
    const before = estimateUteBill(input.tariff, { ...base, kwh, vallePct: input.vallePct })
    const after = estimateUteBill(input.tariff, {
      kwh: imported,
      potenciaKw: newPotenciaKw,
      puntaPct: pct(bands.punta),
      vallePct: pct(bands.valle),
    })
    billBefore += before.total * at.price
    billAfter += after.total * at.price
    return {
      consumption: kwh,
      generation: generation[i]!,
      selfUsed,
      exported: generation[i]! - selfUsed,
      imported,
    }
  })

  const exported = sum(months.map(m => m.exported))
  const imported = sum(months.map(m => m.imported))
  const paidExport = Math.min(exported, imported)
  const exportCredit =
    paidExport *
    exportPriceUyu(input.tariff, input.rules, input.usdUyu) *
    at.price *
    at.exportShare *
    (1 - clamp(input.assumptions.irpfPct, 0, 100) / 100)

  return {
    months,
    consumption: annualConsumption,
    generation: sum(generation),
    selfUsed: sum(months.map(m => m.selfUsed)),
    exported,
    imported,
    paidExport,
    excessExport: exported - paidExport,
    billBefore,
    billAfter,
    exportCredit,
    saving: billBefore - billAfter + exportCredit,
  }
}

/** La potencia que habría que tener contratada: la de hoy, o la del sistema si es mayor. */
export function requiredContractedKw(input: SolarInputs, panels: number): number {
  return Math.max(
    input.contractedKw,
    nominalKw(systemKwp(panels, input.panelWatts), input.inverterKw)
  )
}

/** Lo que cuesta por mes tener más potencia contratada, con IVA. */
export function extraPowerMonthlyUyu(input: SolarInputs, panels: number): number {
  const extra = requiredContractedKw(input, panels) - input.contractedKw
  return extra * uteTariff(input.tariff).potenciaPerKw * (1 + UTE_IVA_RATE)
}

// ---------------------------------------------------------------------------
// La plata a lo largo de los años
// ---------------------------------------------------------------------------

export interface CashFlowYear {
  /** 0 es el día de la compra. */
  year: number
  saving: number
  maintenance: number
  inverter: number
  installments: number
  net: number
  cumulative: number
}

export interface LoanQuote {
  principalUyu: number
  monthlyUyu: number
  totalUyu: number
  /** Cuota menos ahorro del primer año, por mes. Positivo: hay que poner plata encima. */
  gapUyu: number
}

export interface SolarPlan {
  panels: number
  kwp: number
  /** Precio con IVA, en dólares y en pesos. */
  priceUsd: number
  priceUyu: number
  priceRange: SolarPriceRange
  /** `true` cuando el precio lo puso el usuario. */
  priceIsQuoted: boolean
  firstYear: SolarYear
  monthlySaving: number
  contractedKwNeeded: number
  extraPowerMonthly: number
  loan: LoanQuote | null
  cashFlow: CashFlowYear[]
  /** Lo que se termina pagando por el sistema (comisión e intereses incluidos) / ahorro del año 1. */
  simplePaybackYears: number | null
  /**
   * Años hasta que lo acumulado, con mantenimiento, inversor y cuotas, deja de ser negativo para
   * siempre. `null`: no pasa dentro del horizonte.
   */
  paybackYears: number | null
  /** Valor de hoy de todos los flujos, a la tasa de descuento. */
  npvUyu: number
  /** Rentabilidad anual por encima de la inflación. `null` si nunca se recupera. */
  irrPct: number | null
}

export function netPresentValue(flows: readonly number[], ratePct: number): number {
  return flows.reduce((acc, f, year) => acc + f / Math.pow(1 + ratePct / 100, year), 0)
}

/**
 * La tasa que hace cero el valor de hoy de los flujos, en %. `null` cuando no hay inversión propia o
 * cuando lo que vuelve no alcanza a cubrirla en ningún caso razonable.
 */
export function internalRateOfReturn(flows: readonly number[]): number | null {
  if (!flows.some(f => f < 0) || !flows.some(f => f > 0)) return null
  let low = -50
  let high = 200
  if (netPresentValue(flows, low) <= 0 || netPresentValue(flows, high) >= 0) return null
  for (let i = 0; i < 80; i++) {
    const mid = (low + high) / 2
    if (netPresentValue(flows, mid) > 0) low = mid
    else high = mid
  }
  return (low + high) / 2
}

/** El último cruce de cero hacia arriba, con fracción de año. */
export function paybackFrom(cashFlow: readonly Pick<CashFlowYear, 'net' | 'cumulative'>[]) {
  let lastNegative = -1
  cashFlow.forEach((y, i) => {
    if (y.cumulative < 0) lastNegative = i
  })
  if (lastNegative === -1) return 0
  const next = cashFlow[lastNegative + 1]
  if (!next) return null
  return lastNegative - cashFlow[lastNegative]!.cumulative / next.net
}

/** Capital y cuota del préstamo, en pesos. */
export function quoteSolarLoan(priceUyu: number, loan: SolarLoan) {
  const financed = priceUyu * (clamp(loan.financedPct, 0, 100) / 100)
  const principalUyu = financed * (1 + Math.max(0, loan.feePct) / 100)
  const { cuota, total } = frenchInstallment(
    principalUyu,
    monthlyRateFromTea(Math.max(0, loan.teaPct), loan.ivaOnInterest),
    loan.months
  )
  return { ownUyu: priceUyu - financed, principalUyu, monthlyUyu: cuota, totalUyu: total }
}

function conditionsOf(input: SolarInputs, year: number): YearConditions {
  const a = input.assumptions
  // El precio spot de la reforma no depende del contrato de 10 años: no se recorta al vencer.
  const contractOver = input.rules === 'actual' && year > SOLAR_RULES.contractYears
  return {
    output: Math.pow(1 - a.degradationPct / 100, year - 1),
    price: Math.pow(1 + a.tariffGrowthPct / 100, year - 1),
    exportShare: contractOver ? clamp(a.afterContractPct, 0, 100) / 100 : 1,
  }
}

/** Todo lo que pasa con un sistema de `panels` paneles. */
export function evaluateSolarPlan(input: SolarInputs, panels: number): SolarPlan {
  const a = input.assumptions
  const kwp = systemKwp(panels, input.panelWatts)
  const priceRange = estimatePriceUsd(kwp)
  const priceIsQuoted = input.priceUsd !== null && input.priceUsd > 0
  const priceUsd = priceIsQuoted
    ? input.priceIncludesIva
      ? input.priceUsd!
      : addIvaExceptPanels(input.priceUsd!, kwp)
    : priceRange.mid
  const priceUyu = priceUsd * input.usdUyu

  const firstYear = simulateSolarYear(input, panels)
  const monthlySaving = firstYear.saving / MONTHS_PER_YEAR
  const quote = input.loan ? quoteSolarLoan(priceUyu, input.loan) : null

  const cashFlow: CashFlowYear[] = []
  let cumulative = -(quote ? quote.ownUyu : priceUyu)
  cashFlow.push({
    year: 0,
    saving: 0,
    maintenance: 0,
    inverter: 0,
    installments: 0,
    net: cumulative,
    cumulative,
  })
  for (let year = 1; year <= a.horizonYears; year++) {
    const saving = simulateSolarYear(input, panels, conditionsOf(input, year)).saving
    const maintenance = priceUyu * (a.maintenancePct / 100)
    const inverter = year === a.inverterYear ? priceUyu * (a.inverterPct / 100) : 0
    let installments = 0
    if (quote && input.loan) {
      const paid = clamp(input.loan.months - (year - 1) * MONTHS_PER_YEAR, 0, MONTHS_PER_YEAR)
      const eroded =
        input.loan.currency === 'UYU' ? Math.pow(1 + a.inflationPct / 100, year - 0.5) : 1
      installments = (paid * quote.monthlyUyu) / eroded
    }
    const net = saving - maintenance - inverter - installments
    cumulative += net
    cashFlow.push({ year, saving, maintenance, inverter, installments, net, cumulative })
  }

  const flows = cashFlow.map(y => y.net)
  const outlay = quote ? quote.ownUyu + quote.totalUyu : priceUyu
  return {
    panels,
    kwp,
    priceUsd,
    priceUyu,
    priceRange,
    priceIsQuoted,
    firstYear,
    monthlySaving,
    contractedKwNeeded: requiredContractedKw(input, panels),
    extraPowerMonthly: extraPowerMonthlyUyu(input, panels),
    loan: quote
      ? {
          principalUyu: quote.principalUyu,
          monthlyUyu: quote.monthlyUyu,
          totalUyu: quote.totalUyu,
          gapUyu: quote.monthlyUyu - monthlySaving,
        }
      : null,
    cashFlow,
    simplePaybackYears: firstYear.saving > 0 ? outlay / firstYear.saving : null,
    paybackYears: paybackFrom(cashFlow),
    npvUyu: netPresentValue(flows, a.discountPct),
    irrPct: internalRateOfReturn(flows),
  }
}

// ---------------------------------------------------------------------------
// Qué tamaño
// ---------------------------------------------------------------------------

/** Más paneles que esto no es una casa, y la cuenta de cada tamaño se nota al escribir. */
export const MAX_PANELS = 60

/**
 * El sistema que mejor cumple lo que se pidió. Prueba todos los tamaños que UTE habilitaría
 * (generación hasta el consumo del año) y elige; un tamaño escrito a mano se respeta tal cual,
 * aunque pase algún límite: eso lo dicen los obstáculos.
 */
export function recommendSolarPlan(input: SolarInputs): SolarPlan {
  if (input.panels !== null && input.panels > 0) {
    return evaluateSolarPlan(input, Math.min(MAX_PANELS, Math.round(input.panels)))
  }
  const max = clamp(maxPanelsByConsumption(input), 1, MAX_PANELS)
  if (input.goal === 'cubrir') return evaluateSolarPlan(input, max)

  let plans = Array.from({ length: max }, (_, i) => evaluateSolarPlan(input, i + 1))
  if (input.goal === 'potencia-actual') {
    const fitting = plans.filter(p => p.contractedKwNeeded <= input.contractedKw)
    plans = fitting.length ? fitting : plans.slice(0, 1)
  }
  if (input.goal === 'gastar-menos') {
    // Primero los que se recuperan mientras UTE está obligada a comprar; si no hay, los que se
    // recuperan alguna vez; si tampoco, todos.
    const recovered = plans.filter(p => p.paybackYears !== null)
    const inContract = recovered.filter(p => p.paybackYears! <= SOLAR_RULES.contractYears)
    const pool = inContract.length ? inContract : recovered.length ? recovered : plans
    return pool.reduce((best, p) =>
      p.priceUyu < best.priceUyu || (p.priceUyu === best.priceUyu && p.npvUyu > best.npvUyu)
        ? p
        : best
    )
  }
  return plans.reduce((best, p) => (p.npvUyu > best.npvUyu ? p : best))
}

// ---------------------------------------------------------------------------
// Veredicto
// ---------------------------------------------------------------------------

export type SolarVerdict = 'conviene' | 'justo' | 'no'

/** Hasta acá decimos «da justo»; más allá, «no te conviene». Criterio propio, a la vista. */
export const TIGHT_PAYBACK_YEARS = 15

/**
 * El criterio, entero: conviene si se recupera antes de que venza el contrato de 10 años con UTE,
 * que es lo único que hoy está garantizado; da justo hasta los 15; después, no.
 */
export function solarVerdict(paybackYears: number | null): SolarVerdict {
  if (paybackYears === null || paybackYears > TIGHT_PAYBACK_YEARS) return 'no'
  return paybackYears <= SOLAR_RULES.contractYears ? 'conviene' : 'justo'
}

// ---------------------------------------------------------------------------
// Qué pasa si…
// ---------------------------------------------------------------------------

export type SolarWhatIfId =
  'precio-bajo' | 'precio-alto' | 'reforma-2027' | 'sin-venta' | 'mediodia' | 'menos-sol'

export interface SolarWhatIf {
  id: SolarWhatIfId
  monthlySaving: number
  paybackYears: number | null
}

/** El mismo sistema con un solo dato cambiado cada vez. */
export function solarWhatIfs(input: SolarInputs, plan: SolarPlan): SolarWhatIf[] {
  const run = (id: SolarWhatIfId, over: Partial<SolarInputs>): SolarWhatIf => {
    const p = evaluateSolarPlan({ ...input, ...over }, plan.panels)
    return { id, monthlySaving: p.monthlySaving, paybackYears: p.paybackYears }
  }
  const price = (factor: number) => ({ priceUsd: plan.priceUsd * factor, priceIncludesIva: true })
  const rows: SolarWhatIf[] = [
    run('precio-bajo', price(SOLAR_PRICE_WHAT_IF.low)),
    run('precio-alto', price(SOLAR_PRICE_WHAT_IF.high)),
  ]
  if (input.rules === 'actual') {
    rows.push(run('reforma-2027', { rules: 'reforma-2027' }))
    rows.push(run('sin-venta', { assumptions: { ...input.assumptions, afterContractPct: 0 } }))
  }
  if (input.selfUsePct === null && !input.shiftToMidday) {
    rows.push(run('mediodia', { shiftToMidday: true }))
  }
  rows.push(run('menos-sol', { annualGenerationKwh: plan.firstYear.generation * 0.9 }))
  return rows
}

// ---------------------------------------------------------------------------
// Antes de gastar: la tarifa
// ---------------------------------------------------------------------------

export interface SolarTariffRow {
  tariff: UteTariffId
  isCurrent: boolean
  /** Factura mensual promedio sin paneles. */
  billWithout: number
  /** Lo mismo con el sistema elegido, ya descontado lo que paga UTE. */
  billWith: number
  /** Recupero si primero se pasa a esa tarifa: el ahorro se mide contra ella. */
  paybackYears: number | null
  /** La potencia contratada no alcanza para esta tarifa. */
  ineligibleReason: string | null
}

/** Las tres tarifas, con y sin paneles, para el mismo consumo y las mismas franjas. */
export function compareTariffsWithSolar(input: SolarInputs, panels: number): SolarTariffRow[] {
  return (['simple', 'doble', 'triple'] as const).map(tariff => {
    const plan = evaluateSolarPlan({ ...input, tariff }, panels)
    const year = plan.firstYear
    return {
      tariff,
      isCurrent: tariff === input.tariff,
      billWithout: year.billBefore / MONTHS_PER_YEAR,
      billWith: (year.billBefore - year.saving) / MONTHS_PER_YEAR,
      paybackYears: plan.paybackYears,
      ineligibleReason: estimateUteBill(tariff, {
        kwh: input.kwhMonthly,
        potenciaKw: input.contractedKw,
        puntaPct: input.puntaPct,
        vallePct: input.vallePct,
      }).ineligibleReason,
    }
  })
}

/**
 * El recupero de verdad cuando cambiar de tarifa ya baja la factura sin gastar: a cada año se le
 * resta lo que ese cambio ahorraba solo.
 */
export function paybackOverTariffSwitch(
  input: SolarInputs,
  plan: SolarPlan,
  switchMonthlySaving: number
): number | null {
  let cumulative = 0
  const flows = plan.cashFlow.map(y => {
    const free =
      y.year === 0 ? 0 : switchMonthlySaving * MONTHS_PER_YEAR * conditionsOf(input, y.year).price
    const net = y.net - free
    cumulative += net
    return { net, cumulative }
  })
  return paybackFrom(flows)
}

/** La tarifa más barata sin paneles y lo que se ahorra por mes al pasarse. 0 = ya la tenés. */
export function bestTariffSwitch(rows: readonly SolarTariffRow[]): {
  tariff: UteTariffId
  monthlySaving: number
} {
  const current = rows.find(r => r.isCurrent)!
  const best = rows
    .filter(r => r.isCurrent || !r.ineligibleReason)
    .reduce((a, b) => (b.billWithout < a.billWithout ? b : a))
  return { tariff: best.tariff, monthlySaving: current.billWithout - best.billWithout }
}

/** Lo que daría cambiar de tarifa sin comprar paneles, y el recupero contra esa factura más baja. */
export interface SolarTariffSwitch {
  tariff: UteTariffId
  monthlySaving: number
  paybackYears: number | null
}

export function solarTariffSwitch(
  input: SolarInputs,
  plan: SolarPlan,
  rows: readonly SolarTariffRow[] = compareTariffsWithSolar(input, plan.panels)
): SolarTariffSwitch {
  const best = bestTariffSwitch(rows)
  return { ...best, paybackYears: paybackOverTariffSwitch(input, plan, best.monthlySaving) }
}

// ---------------------------------------------------------------------------
// Obstáculos
// ---------------------------------------------------------------------------

export type SolarObstacleId = 'tope-anual' | 'potencia' | 'corriente'

export interface SolarObstacle {
  id: SolarObstacleId
  /** `ok`: entra. `costo`: entra pagando o con trámite. `bloquea`: UTE no lo habilita así. */
  status: 'ok' | 'costo' | 'bloquea'
  /** Lo que pide el sistema y el límite, en la unidad de cada regla (kWh por año o kW). */
  value: number
  limit: number
}

/** Los tres límites de la microgeneración contra este sistema. */
export function solarObstacles(input: SolarInputs, plan: SolarPlan): SolarObstacle[] {
  const { generation, consumption } = plan.firstYear
  const nominal = nominalKw(plan.kwp, input.inverterKw)
  const amps = currentLimitKw(input.phase)
  // Un centésimo de tolerancia: 4,6 kW contra 4,6 kW no es un problema de potencia.
  const over = (value: number, limit: number) => value > limit + 0.01
  return [
    {
      id: 'tope-anual',
      status: over(generation, consumption) ? 'bloquea' : 'ok',
      value: generation,
      limit: consumption,
    },
    {
      id: 'potencia',
      status: over(nominal, input.contractedKw) ? 'costo' : 'ok',
      value: nominal,
      limit: input.contractedKw,
    },
    {
      id: 'corriente',
      status: over(nominal, amps.min) ? 'costo' : 'ok',
      value: nominal,
      limit: amps.min,
    },
  ]
}

// ---------------------------------------------------------------------------
// La factura leída
// ---------------------------------------------------------------------------

/** Lo que la factura permite completar. Un campo que no se leyó no aparece. */
export interface SolarReadingInputs {
  values: Partial<
    Pick<
      SolarInputs,
      'kwhMonthly' | 'monthlyProfile' | 'tariff' | 'contractedKw' | 'puntaPct' | 'vallePct'
    >
  >
  /** De dónde salió el consumo: decide cuánto confiar en él. */
  consumptionFrom: 'doce-meses' | 'algunos-meses' | 'periodo' | 'importe' | null
}

const DAY_MS = 86_400_000
const DAYS_PER_MONTH = 365 / 12

const isNumber = (n: number | null | undefined): n is number =>
  typeof n === 'number' && Number.isFinite(n)

/** Días del período, contando desde la lectura anterior. `null` si las fechas no sirven. */
function periodDays(from: string | null, to: string | null): number | null {
  if (!from || !to) return null
  const days = Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS)
  return Number.isFinite(days) && days > 0 && days <= 400 ? days : null
}

/**
 * De la factura leída a los campos del formulario. Sólo completa lo que la factura dice; nada se
 * inventa. El consumo sale, en este orden, de los doce meses del gráfico, de los meses que haya, del
 * período facturado (llevado a un mes si no tiene entre 25 y 35 días) y, si no hay ni un kWh, del
 * importe, que puede traer deuda u otros cargos.
 */
export function readingToInputs(reading: UteBillReading): SolarReadingInputs {
  const values: SolarReadingInputs['values'] = {}
  if (reading.tariff) values.tariff = reading.tariff
  if (isNumber(reading.contractedKw) && reading.contractedKw > 0) {
    values.contractedKw = reading.contractedKw
  }

  const bands = [reading.kwhPeak, reading.kwhFlat, reading.kwhValley]
  const bandTotal = sum(bands.filter(isNumber))
  const total = isNumber(reading.kwhTotal) && reading.kwhTotal > 0 ? reading.kwhTotal : bandTotal
  if (total > 0) {
    if (isNumber(reading.kwhPeak)) {
      values.puntaPct = Math.round(clamp((reading.kwhPeak / total) * 100, 0, 100))
    }
    if (isNumber(reading.kwhValley)) {
      values.vallePct = Math.round(clamp((reading.kwhValley / total) * 100, 0, 100))
    }
  }

  // El último dato de cada mes del año: una factura puede mostrar trece barras.
  const byMonth = new Map<number, number>()
  for (const { month, kwh } of [...reading.monthlyKwh].sort((a, b) =>
    a.month.localeCompare(b.month)
  )) {
    const n = /^\d{4}-(\d{2})$/.exec(month)?.[1]
    if (n && Number(n) >= 1 && Number(n) <= 12 && isNumber(kwh) && kwh >= 0) {
      byMonth.set(Number(n), kwh)
    }
  }
  if (byMonth.size > 0) {
    const mean = sum([...byMonth.values()]) / byMonth.size
    if (byMonth.size === MONTHS_PER_YEAR) {
      values.monthlyProfile = Array.from({ length: MONTHS_PER_YEAR }, (_, i) => byMonth.get(i + 1)!)
      values.kwhMonthly = Math.round(mean)
      return { values, consumptionFrom: 'doce-meses' }
    }
    values.kwhMonthly = Math.round(mean)
    return { values, consumptionFrom: 'algunos-meses' }
  }

  if (total > 0) {
    const days = periodDays(reading.periodFrom, reading.periodTo)
    const isMonth = days === null || (days >= 25 && days <= 35)
    values.kwhMonthly = Math.round(isMonth ? total : (total / days) * DAYS_PER_MONTH)
    return { values, consumptionFrom: 'periodo' }
  }

  if (isNumber(reading.totalUyu) && reading.totalUyu > 0) {
    const kwh = kwhFromBill(reading.totalUyu, { ...defaultSolarInputs(), ...values })
    if (kwh > 0) {
      values.kwhMonthly = kwh
      return { values, consumptionFrom: 'importe' }
    }
  }
  return { values, consumptionFrom: null }
}
