import { describe, expect, it } from 'vitest'
import { UTE_IVA_RATE, estimateUteBill, uteTariff } from '../../utils/householdBills'
import {
  PANEL_USD_PER_WATT,
  ROOF_YIELD,
  SOLAR_DEFAULTS,
  SOLAR_DEPARTMENTS,
  SOLAR_PRICE_POINTS,
  SOLAR_PRICE_SPREAD,
  SOLAR_SOURCES,
  solarSourceUrl,
} from '../../utils/solarAssumptions'
import {
  MAX_SHARE_OF_CONSUMPTION,
  SOLAR_PRICE_FIT,
  addIvaExceptPanels,
  bestTariffSwitch,
  compareTariffsWithSolar,
  currentLimitKw,
  defaultSolarInputs,
  estimatePriceUsd,
  exportPriceUyu,
  extraPowerMonthlyUyu,
  internalRateOfReturn,
  kwhFromBill,
  maxPanelsByConsumption,
  monthlyGeneration,
  netPresentValue,
  nominalKw,
  paybackFrom,
  paybackOverTariffSwitch,
  quoteSolarLoan,
  readingToInputs,
  recommendSolarPlan,
  roofFactor,
  selfUseShare,
  simulateSolarYear,
  solarObstacles,
  solarVerdict,
  solarWhatIfs,
  type SolarInputs,
} from '../../utils/solarCalculator'
import { SOLAR_SYSTEMS } from '../../utils/solarDirectory'

const sum = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0)

/**
 * Caso de referencia, anónimo: 10.366 kWh por año en Residencial Doble Horario con 4,6 kW
 * contratados, y un presupuesto de 22 paneles de 460 W con inversor de 8 kW que promete 13.100 kWh
 * por año a USD 10.980 con IVA.
 */
const REFERENCE = defaultSolarInputs({
  monthlyProfile: [958, 918, 635, 736, 797, 867, 887, 877, 998, 807, 827, 1059],
  tariff: 'doble',
  contractedKw: 4.6,
  panels: 22,
  panelWatts: 460,
  annualGenerationKwh: 13_100,
  inverterKw: 8,
  priceUsd: 10_980,
  selfUsePct: 30,
  usdUyu: 41.52,
})

describe('caso de referencia', () => {
  const plan = recommendSolarPlan(REFERENCE)

  it('reproduce la energía: sólo se paga lo entregado hasta lo comprado', () => {
    const y = plan.firstYear
    expect(y.consumption).toBe(10_366)
    expect(y.generation).toBeCloseTo(13_100, 6)
    expect(y.selfUsed).toBeCloseTo(3_930, 6)
    expect(y.exported).toBeCloseTo(9_170, 6)
    expect(y.imported).toBeCloseTo(6_436, 6)
    expect(y.paidExport).toBeCloseTo(6_436, 6)
    expect(y.excessExport).toBeCloseTo(2_734, 6)
  })

  it('ahorra unos 3.800 pesos por mes, contando la potencia extra', () => {
    // Cuenta a mano: usado × fuera de punta × IVA + pagado × fuera de punta − 12 % − 3,4 kW más.
    const offPeak = uteTariff('doble').bands!.llano
    const byHand =
      3_930 * offPeak * (1 + UTE_IVA_RATE) +
      6_436 * offPeak * 0.88 -
      3.4 * uteTariff('doble').potenciaPerKw * (1 + UTE_IVA_RATE) * 12
    expect(plan.firstYear.saving).toBeCloseTo(byHand, 0)
    expect(plan.monthlySaving).toBeGreaterThan(3_780)
    expect(plan.monthlySaving).toBeLessThan(3_840)
  })

  it('se paga en unos 10,4 años en 36 cuotas al 0 % con 4,5 % de comisión, y en 10,0 al contado', () => {
    expect(plan.simplePaybackYears).toBeCloseTo(9.96, 1)
    const financed = recommendSolarPlan({
      ...REFERENCE,
      loan: {
        financedPct: 100,
        teaPct: 0,
        ivaOnInterest: false,
        months: 36,
        feePct: 4.5,
        currency: 'USD',
      },
    })
    expect(financed.simplePaybackYears).toBeCloseTo(10.4, 1)
    expect(financed.loan!.monthlyUyu).toBeCloseTo((10_980 * 1.045 * 41.52) / 36, 6)
    expect(financed.loan!.gapUyu).toBeGreaterThan(9_000)
  })

  it('con mantenimiento, inversor y fin de contrato tarda más que la cuenta simple', () => {
    expect(plan.paybackYears!).toBeGreaterThan(plan.simplePaybackYears! + 2)
    expect(solarVerdict(plan.paybackYears)).toBe('justo')
  })

  it('marca los tres límites: genera más de lo que consume, y pide potencia y corriente', () => {
    expect(solarObstacles(REFERENCE, plan).map(o => o.status)).toEqual([
      'bloquea',
      'costo',
      'costo',
    ])
  })
})

describe('quién se beneficia', () => {
  const at = (kwhMonthly: number, over: Partial<SolarInputs> = {}) =>
    recommendSolarPlan(defaultSolarInputs({ kwhMonthly, ...over }))

  it('en la Simple, al que consume poco no le conviene y al que consume mucho sí', () => {
    expect(at(150).paybackYears).toBeNull()
    expect(solarVerdict(at(230).paybackYears)).toBe('no')
    expect(at(230).npvUyu).toBeLessThan(0)
    expect(solarVerdict(at(500).paybackYears)).toBe('conviene')
    expect(solarVerdict(at(900).paybackYears)).toBe('conviene')
  })

  it('más consumo nunca alarga el recupero', () => {
    const years = [230, 280, 350, 425, 500, 700, 900].map(k => at(k).paybackYears ?? Infinity)
    expect([...years].sort((a, b) => b - a)).toEqual(years)
  })

  it('en Doble y Triple los paneles tardan más: el sol cae en las horas baratas', () => {
    const simple = at(500).paybackYears!
    expect(at(500, { tariff: 'doble' }).paybackYears!).toBeGreaterThan(simple)
    expect(at(500, { tariff: 'triple' }).paybackYears!).toBeGreaterThan(simple)
  })

  it('el criterio del veredicto son los 10 años de contrato y los 15 de paciencia', () => {
    expect([0, 10, 10.1, 15, 15.1, null].map(solarVerdict)).toEqual([
      'conviene',
      'conviene',
      'justo',
      'justo',
      'no',
      'no',
    ])
  })
})

describe('invariantes', () => {
  const cases: SolarInputs[] = []
  for (const kwhMonthly of [120, 260, 480, 900, 2_000])
    for (const tariff of ['simple', 'doble', 'triple'] as const)
      for (const rules of ['actual', 'reforma-2027'] as const)
        cases.push(defaultSolarInputs({ kwhMonthly, tariff, rules }))

  it('nunca ahorra más que la factura ni recomienda generar más de lo que se consume', () => {
    for (const input of cases) {
      const plan = recommendSolarPlan(input)
      const y = plan.firstYear
      expect(y.saving).toBeLessThan(y.billBefore)
      expect(y.generation).toBeLessThanOrEqual(y.consumption)
      expect(y.selfUsed + y.exported).toBeCloseTo(y.generation, 6)
      expect(y.selfUsed + y.imported).toBeCloseTo(y.consumption, 6)
      expect(y.paidExport).toBeLessThanOrEqual(y.imported)
      expect(y.selfUsed).toBeLessThanOrEqual(y.consumption * MAX_SHARE_OF_CONSUMPTION + 1e-6)
    }
  })

  it('un precio más alto nunca mejora la rentabilidad ni acorta el recupero', () => {
    const base = defaultSolarInputs({ kwhMonthly: 600, panels: 8 })
    const plans = [6_000, 8_000, 11_000, 15_000].map(priceUsd =>
      recommendSolarPlan({ ...base, priceUsd })
    )
    for (let i = 1; i < plans.length; i++) {
      expect(plans[i]!.irrPct!).toBeLessThan(plans[i - 1]!.irrPct!)
      expect(plans[i]!.paybackYears!).toBeGreaterThan(plans[i - 1]!.paybackYears!)
    }
  })

  it('sin paneles la factura no cambia', () => {
    const y = simulateSolarYear(defaultSolarInputs(), 0)
    expect(y.saving).toBeCloseTo(0, 2)
    expect(y.billBefore).toBeCloseTo(
      12 *
        estimateUteBill('simple', { kwh: 350, potenciaKw: 4.6, puntaPct: 20, vallePct: 15 }).total,
      2
    )
  })
})

describe('generación', () => {
  it('cubre los 19 departamentos con doce meses y valores de PVGIS verosímiles', () => {
    expect(SOLAR_DEPARTMENTS).toHaveLength(19)
    for (const d of SOLAR_DEPARTMENTS) {
      expect(d.monthlyYield).toHaveLength(12)
      expect(sum(d.monthlyYield)).toBeGreaterThan(1_350)
      expect(sum(d.monthlyYield)).toBeLessThan(1_440)
      // Verano contra invierno en el hemisferio sur.
      expect(d.monthlyYield[11]!).toBeGreaterThan(d.monthlyYield[5]! * 1.6)
    }
  })

  it('el norte a 30° es el mejor techo; plano rinde igual mire a donde mire', () => {
    expect(roofFactor('N', 30)).toBe(1)
    for (const o of Object.keys(ROOF_YIELD) as (keyof typeof ROOF_YIELD)[]) {
      expect(roofFactor(o, 0)).toBeCloseTo(roofFactor('N', 0), 6)
      expect(roofFactor(o, 25)).toBeLessThanOrEqual(1)
    }
    expect(roofFactor('S', 45)).toBeLessThan(0.5)
    expect(roofFactor('N', 15)).toBeCloseTo((roofFactor('N', 10) + roofFactor('N', 20)) / 2, 6)
    expect(roofFactor('N', 80)).toBe(roofFactor('N', 45))
  })

  it('la generación del presupuesto se reparte con el perfil del lugar', () => {
    const months = monthlyGeneration(defaultSolarInputs({ annualGenerationKwh: 6_000 }), 3)
    expect(sum(months)).toBeCloseTo(6_000, 6)
    expect(months[0]!).toBeGreaterThan(months[5]!)
  })

  it('el tope de paneles es el consumo del año', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500 })
    const max = maxPanelsByConsumption(input)
    expect(simulateSolarYear(input, max).generation).toBeLessThanOrEqual(6_000)
    expect(simulateSolarYear(input, max + 1).generation).toBeGreaterThan(6_000)
  })
})

describe('autoconsumo', () => {
  it('baja con el tamaño, y lo usado en kWh nunca baja', () => {
    const ratios = [0.05, 0.25, 0.4, 0.5, 0.75, 1, 1.5]
    for (const shifted of [false, true]) {
      const shares = ratios.map(r => selfUseShare(r, shifted))
      const used = ratios.map((r, i) => r * shares[i]!)
      for (let i = 1; i < ratios.length; i++) {
        expect(shares[i]!).toBeLessThan(shares[i - 1]!)
        expect(used[i]!).toBeGreaterThanOrEqual(used[i - 1]! - 1e-9)
      }
    }
    expect(selfUseShare(1, false)).toBeCloseTo(0.29, 6)
    expect(selfUseShare(0.5, true)).toBeCloseTo(0.68, 6)
  })

  it('pasar consumo al mediodía ahorra más', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500, panels: 7 })
    expect(recommendSolarPlan({ ...input, shiftToMidday: true }).monthlySaving).toBeGreaterThan(
      recommendSolarPlan(input).monthlySaving
    )
  })
})

describe('potencia y corriente', () => {
  it('la potencia nominal es la menor entre paneles e inversor', () => {
    expect(nominalKw(10.12, 8)).toBe(8)
    expect(nominalKw(3, 5)).toBe(3)
    expect(nominalKw(4.13, null)).toBe(4.13)
  })

  it('16 A son 3,68 kW en monofásico y 6,4 u 11 kW en trifásico', () => {
    expect(currentLimitKw('mono').max).toBeCloseTo(3.68, 2)
    expect(currentLimitKw('tri').min).toBeCloseTo(6.37, 2)
    expect(currentLimitKw('tri').max).toBeCloseTo(11.04, 2)
  })

  it('subir la potencia se paga todos los meses, con IVA', () => {
    const input = defaultSolarInputs({ contractedKw: 3.5 })
    expect(extraPowerMonthlyUyu(input, 10)).toBeCloseTo((5.9 - 3.5) * 83.2 * 1.22, 6)
    expect(extraPowerMonthlyUyu(input, 5)).toBe(0)
  })

  it('«potencia actual» no pide más potencia, y «cubrir» llega al tope', () => {
    const input = defaultSolarInputs({ kwhMonthly: 900, contractedKw: 4.6 })
    const fit = recommendSolarPlan({ ...input, goal: 'potencia-actual' })
    expect(fit.contractedKwNeeded).toBe(4.6)
    const cover = recommendSolarPlan({ ...input, goal: 'cubrir' })
    expect(cover.panels).toBe(maxPanelsByConsumption(input))
    const cheap = recommendSolarPlan({ ...input, goal: 'gastar-menos' })
    expect(cheap.priceUyu).toBeLessThanOrEqual(fit.priceUyu)
    const best = recommendSolarPlan({ ...input, goal: 'ahorro' })
    for (const other of [fit, cover, cheap]) {
      expect(best.npvUyu).toBeGreaterThanOrEqual(other.npvUyu)
    }
  })
})

describe('precio', () => {
  it('sólo usa precios que el directorio confirma instalados', () => {
    // El directorio relee cada aviso: si uno deja de estar confirmado, sale también de esta cuenta.
    for (const point of SOLAR_PRICE_POINTS) {
      const listed = SOLAR_SYSTEMS.some(
        system =>
          system.installed &&
          system.url === point.url &&
          (system.min + system.max) / 2 === point.usd &&
          (system.vat === 'incluido') === point.ivaClear
      )
      expect(listed, `${point.seller}, ${point.kwp} kWp`).toBe(true)
    }
  })

  it('la mayoría de los precios publicados cae en el rango que se muestra', () => {
    const inside = SOLAR_PRICE_POINTS.filter(p => {
      const range = estimatePriceUsd(p.kwp)
      return p.usd >= range.low && p.usd <= range.high
    })
    expect(inside.length / SOLAR_PRICE_POINTS.length).toBeGreaterThan(0.6)
    expect(SOLAR_PRICE_SPREAD.low).toBeLessThan(1)
  })

  it('tiene costo fijo, y no baja del sistema más chico con precio publicado', () => {
    expect(SOLAR_PRICE_FIT.fixedUsd).toBeGreaterThan(3_000)
    expect(estimatePriceUsd(1).mid).toBe(estimatePriceUsd(3).mid)
    expect(estimatePriceUsd(1).belowPublished).toBe(true)
    expect(estimatePriceUsd(6).mid).toBeGreaterThan(estimatePriceUsd(3).mid)
  })

  it('el IVA se suma a todo menos a los paneles', () => {
    const panels = 5_000 * PANEL_USD_PER_WATT
    expect(addIvaExceptPanels(8_000, 5)).toBeCloseTo(8_000 + (8_000 - panels) * 0.22, 6)
    const quoted = recommendSolarPlan(
      defaultSolarInputs({ panels: 8, priceUsd: 8_000, priceIncludesIva: false })
    )
    expect(quoted.priceUsd).toBeGreaterThan(8_000)
    expect(quoted.priceUsd).toBeLessThan(8_000 * 1.22)
  })
})

describe('flujo de fondos', () => {
  it('valor actual y tasa de retorno coinciden con un caso conocido', () => {
    expect(netPresentValue([-1_000, 1_100], 10)).toBeCloseTo(0, 6)
    expect(internalRateOfReturn([-1_000, 1_100])).toBeCloseTo(10, 4)
    // 1.000 = 400/(1+r) + 400/(1+r)², o sea r = −13,67 %.
    expect(internalRateOfReturn([-1_000, 400, 400])).toBeCloseTo(-13.67, 2)
    expect(internalRateOfReturn([-1_000, 0, 0])).toBeNull()
  })

  it('el recupero es el último cruce: el cambio de inversor puede volver a dejarlo en rojo', () => {
    const flow = (nets: number[]) => {
      let cumulative = 0
      return nets.map(net => ({ net, cumulative: (cumulative += net) }))
    }
    expect(paybackFrom(flow([-100, 50, 50, 50]))).toBe(2)
    expect(paybackFrom(flow([-100, 60, 60, -50, 60]))).toBeCloseTo(3.5, 6)
    expect(paybackFrom(flow([-100, 10]))).toBeNull()
    expect(paybackFrom(flow([0, 10]))).toBe(0)
  })

  it('el panel envejece, el contrato vence y el inversor se cambia', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500 })
    const { cashFlow } = recommendSolarPlan(input)
    expect(cashFlow).toHaveLength(SOLAR_DEFAULTS.horizonYears + 1)
    expect(cashFlow[2]!.saving).toBeLessThan(cashFlow[1]!.saving)
    expect(cashFlow[11]!.saving).toBeLessThan(cashFlow[10]!.saving * 0.8)
    expect(cashFlow.filter(y => y.inverter > 0).map(y => y.year)).toEqual([13])
  })

  it('una tarifa que sube más que la inflación acorta el recupero', () => {
    const input = defaultSolarInputs({ kwhMonthly: 400 })
    const faster = {
      ...input,
      assumptions: { ...input.assumptions, tariffGrowthPct: 2 },
    }
    expect(recommendSolarPlan(faster).paybackYears!).toBeLessThan(
      recommendSolarPlan(input).paybackYears!
    )
  })
})

describe('préstamo', () => {
  const loan = {
    financedPct: 80,
    teaPct: 9,
    ivaOnInterest: true,
    months: 48,
    feePct: 0,
    currency: 'UI',
  } as const

  it('financia una parte y cobra el IVA sobre los intereses', () => {
    const q = quoteSolarLoan(300_000, loan)
    expect(q.ownUyu).toBeCloseTo(60_000, 6)
    expect(q.principalUyu).toBeCloseTo(240_000, 6)
    // Con esa cuota, y pagando cada mes el interés del saldo más su IVA, la deuda termina en cero.
    let balance = q.principalUyu
    for (let month = 0; month < 48; month++) {
      const interest = balance * (Math.pow(1.09, 1 / 12) - 1)
      balance -= q.monthlyUyu - interest * 1.22
    }
    expect(balance).toBeCloseTo(0, 4)
  })

  it('las cuotas se terminan, y una fija en pesos pesa menos con los años', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500, loan })
    const flow = recommendSolarPlan(input).cashFlow
    expect(flow[4]!.installments).toBeGreaterThan(0)
    expect(flow[5]!.installments).toBe(0)
    const pesos = recommendSolarPlan({ ...input, loan: { ...loan, currency: 'UYU' } }).cashFlow
    expect(pesos[4]!.installments).toBeLessThan(flow[4]!.installments)
  })
})

describe('reglas anunciadas para 2027', () => {
  it('pagan la energía al spot y alargan el recupero', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500 })
    expect(exportPriceUyu('simple', 'reforma-2027', 40)).toBeCloseTo(2.308, 3)
    expect(exportPriceUyu('simple', 'actual', 40)).toBe(8.452)
    expect(exportPriceUyu('triple', 'actual', 40)).toBe(5.172)
    expect(recommendSolarPlan({ ...input, rules: 'reforma-2027' }).paybackYears!).toBeGreaterThan(
      recommendSolarPlan(input).paybackYears! * 1.5
    )
  })

  it('la lista de «qué pasa si» cambia un dato por vez', () => {
    const input = defaultSolarInputs({ kwhMonthly: 500 })
    const plan = recommendSolarPlan(input)
    const by = Object.fromEntries(solarWhatIfs(input, plan).map(w => [w.id, w]))
    expect(by['precio-bajo']!.paybackYears!).toBeLessThan(plan.paybackYears!)
    expect(by['precio-alto']!.paybackYears!).toBeGreaterThan(plan.paybackYears!)
    expect(by['reforma-2027']!.monthlySaving).toBeLessThan(plan.monthlySaving)
    expect(by.mediodia!.monthlySaving).toBeGreaterThan(plan.monthlySaving)
    expect(by['menos-sol']!.monthlySaving).toBeLessThan(plan.monthlySaving)
  })
})

describe('antes de gastar, la tarifa', () => {
  const input = defaultSolarInputs({ kwhMonthly: 500, puntaPct: 15, vallePct: 20 })
  const plan = recommendSolarPlan(input)
  const rows = compareTariffsWithSolar(input, plan.panels)

  it('sin paneles coincide con la comparación de la página de la factura', () => {
    for (const row of rows) {
      expect(row.billWithout).toBeCloseTo(
        estimateUteBill(row.tariff, { kwh: 500, potenciaKw: 4.6, puntaPct: 15, vallePct: 20 })
          .total,
        1
      )
      expect(row.billWith).toBeLessThan(row.billWithout)
    }
  })

  it('descontar lo que ya daba el cambio de tarifa alarga el recupero', () => {
    const change = bestTariffSwitch(rows)
    expect(change.tariff).toBe('triple')
    expect(change.monthlySaving).toBeGreaterThan(0)
    expect(paybackOverTariffSwitch(input, plan, change.monthlySaving)!).toBeGreaterThan(
      plan.paybackYears!
    )
    expect(paybackOverTariffSwitch(input, plan, 0)).toBe(plan.paybackYears)
  })

  it('no propone una tarifa que la potencia contratada no admite', () => {
    const small = defaultSolarInputs({ kwhMonthly: 500, contractedKw: 2.2, puntaPct: 5 })
    expect(bestTariffSwitch(compareTariffsWithSolar(small, 3))).toEqual({
      tariff: 'simple',
      monthlySaving: 0,
    })
  })
})

describe('del importe a los kWh', () => {
  it('invierte la factura en las tres tarifas', () => {
    for (const tariff of ['simple', 'doble', 'triple'] as const) {
      const input = defaultSolarInputs({ tariff })
      const total = estimateUteBill(tariff, {
        kwh: 420,
        potenciaKw: input.contractedKw,
        puntaPct: input.puntaPct,
        vallePct: input.vallePct,
      }).total
      expect(kwhFromBill(total, input)).toBe(420)
    }
  })

  it('un importe que no cubre ni los cargos fijos son cero kWh', () => {
    expect(kwhFromBill(300, defaultSolarInputs())).toBe(0)
    expect(kwhFromBill(Number.NaN, defaultSolarInputs())).toBe(0)
  })
})

describe('readingToInputs', () => {
  const EMPTY = {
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
  }
  const year = (y: number, kwh: (m: number) => number, months = 12) =>
    Array.from({ length: months }, (_, i) => ({
      month: `${y}-${String(i + 1).padStart(2, '0')}`,
      kwh: kwh(i + 1),
    }))

  it('una factura ilegible no completa nada', () => {
    expect(readingToInputs(EMPTY)).toEqual({ values: {}, consumptionFrom: null })
  })

  it('con doce meses arma el perfil de enero a diciembre, y manda el dato más nuevo', () => {
    const r = readingToInputs({
      ...EMPTY,
      tariff: 'doble',
      contractedKw: 4.6,
      kwhTotal: 400,
      kwhPeak: 80,
      kwhFlat: 320,
      monthlyKwh: [...year(2026, m => m * 100), { month: '2025-12', kwh: 1 }],
    })
    expect(r.consumptionFrom).toBe('doce-meses')
    expect(r.values.monthlyProfile).toEqual([
      100, 200, 300, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200,
    ])
    expect(r.values).toMatchObject({
      tariff: 'doble',
      contractedKw: 4.6,
      kwhMonthly: 650,
      puntaPct: 20,
    })
    expect(r.values.vallePct).toBeUndefined()
  })

  it('con menos de doce meses usa el promedio y no inventa el resto', () => {
    const r = readingToInputs({ ...EMPTY, monthlyKwh: year(2026, () => 300, 5) })
    expect(r).toEqual({ values: { kwhMonthly: 300 }, consumptionFrom: 'algunos-meses' })
  })

  it('un período largo se lleva a un mes; uno normal queda como está', () => {
    const at = (periodFrom: string, periodTo: string) =>
      readingToInputs({ ...EMPTY, kwhTotal: 600, periodFrom, periodTo }).values.kwhMonthly
    expect(at('2026-11-01', '2026-12-01')).toBe(600)
    expect(at('2026-10-01', '2026-11-30')).toBe(304)
    expect(at('2026-12-01', '2026-11-01')).toBe(600)
  })

  it('suma las franjas cuando falta el total', () => {
    const r = readingToInputs({ ...EMPTY, kwhPeak: 60, kwhFlat: 180, kwhValley: 60 })
    expect(r.values).toMatchObject({ kwhMonthly: 300, puntaPct: 20, vallePct: 20 })
  })

  it('sólo con el importe, estima los kWh con la tarifa leída', () => {
    const r = readingToInputs({ ...EMPTY, tariff: 'triple', totalUyu: 4_000 })
    expect(r.consumptionFrom).toBe('importe')
    expect(r.values.kwhMonthly!).toBeGreaterThan(200)
  })

  it('ignora meses mal escritos o negativos', () => {
    const r = readingToInputs({
      ...EMPTY,
      monthlyKwh: [
        { month: '2026-13', kwh: 5 },
        { month: 'enero', kwh: 5 },
        { month: '2026-02', kwh: -3 },
        { month: '2026-03', kwh: 250 },
      ],
    })
    expect(r.values.kwhMonthly).toBe(250)
  })
})

describe('fuentes', () => {
  it('son únicas, https, y se encuentran por id', () => {
    expect(new Set(SOLAR_SOURCES.map(s => s.id)).size).toBe(SOLAR_SOURCES.length)
    for (const s of SOLAR_SOURCES) expect(s.url).toMatch(/^https:\/\//)
    expect(solarSourceUrl('decreto-173')).toContain('impo.com.uy')
    expect(() => solarSourceUrl('nada')).toThrow()
  })
})
