// El formulario de la calculadora de paneles solares: qué pasa a la cuenta, qué completa una factura
// leída, qué viaja en el enlace, y las frases que dependen del resultado.
import { describe, expect, it } from 'vitest'
import {
  defaultSolarInputs,
  evaluateSolarPlan,
  recommendSolarPlan,
  solarObstacles,
  solarTariffSwitch,
} from '../../utils/solarCalculator'
import {
  applyReadingToForm,
  defaultSolarForm,
  hasSolarQuery,
  setMonthlyAverage,
  solarFormFromQuery,
  solarFormToInputs,
  solarFormToQuery,
  type SolarForm,
} from '../../utils/solarForm'
import {
  SOLAR_GOALS,
  SOLAR_WHAT_IF_LABELS,
  solarBillChange,
  solarCheck,
  solarHeadline,
  solarTariffTip,
  solarYears,
} from '../../utils/solarText'
import type { UteBillReading } from '../../utils/uteBillReading'

const TODAY = 41.52
const formWith = (over: Partial<SolarForm>): SolarForm => ({ ...defaultSolarForm(), ...over })

const reading = (over: Partial<UteBillReading> = {}): UteBillReading => ({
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
  ...over,
})

describe('del formulario a la cuenta', () => {
  it('sin tocar nada es el caso de partida, con el dólar de hoy', () => {
    expect(solarFormToInputs(defaultSolarForm(), TODAY)).toEqual(
      defaultSolarInputs({ usdUyu: TODAY })
    )
  })

  it('un campo vacío o imposible usa el valor de partida o su límite', () => {
    const inputs = solarFormToInputs(
      formWith({ contractedKw: null, panelWatts: 5, panels: 0, priceUsd: null, selfUsePct: 140 }),
      TODAY
    )
    expect(inputs).toMatchObject({
      contractedKw: 4.6,
      panelWatts: 100,
      panels: null,
      priceUsd: null,
      selfUsePct: 100,
    })
  })

  it('punta y valle nunca suman más de 100 %', () => {
    const inputs = solarFormToInputs(formWith({ puntaPct: 70, vallePct: 60 }), TODAY)
    expect(inputs.puntaPct + inputs.vallePct).toBe(100)
  })

  it('con el importe saca los kWh, y sin importe no inventa consumo', () => {
    const byBill = solarFormToInputs(formWith({ consumptionBy: 'pesos', billUyu: 6_000 }), TODAY)
    expect(byBill.kwhMonthly).toBeGreaterThan(300)
    expect(byBill.kwhMonthly).toBeLessThan(600)
    expect(solarFormToInputs(formWith({ consumptionBy: 'pesos' }), TODAY).kwhMonthly).toBe(0)
  })

  it('los doce meses mandan sobre el promedio, y cambiar el promedio los mueve a todos', () => {
    const form = formWith({ monthlyProfile: [600, 600, ...Array(10).fill(300)] })
    expect(solarFormToInputs(form, TODAY).kwhMonthly).toBe(350)
    setMonthlyAverage(form, 700)
    expect(form.monthlyProfile).toEqual([1_200, 1_200, ...Array(10).fill(600)])
    expect(form.kwhMonthly).toBe(700)
  })

  it('el préstamo sólo cuenta si se eligió pagar en cuotas', () => {
    expect(solarFormToInputs(formWith({ withLoan: false }), TODAY).loan).toBeNull()
    expect(solarFormToInputs(formWith({ withLoan: true }), TODAY).loan).toMatchObject({
      currency: 'UI',
      teaPct: 8.83,
      months: 48,
    })
  })
})

describe('la factura leída', () => {
  it('completa lo que trae, avisa qué campos fueron y no toca el resto', () => {
    const form = formWith({ consumptionBy: 'pesos', billUyu: 9_000, departmentId: 'rocha' })
    const applied = applyReadingToForm(
      form,
      reading({ tariff: 'doble', contractedKw: 5.7, kwhTotal: 480, kwhPeak: 96, kwhFlat: 384 })
    )
    expect(form).toMatchObject({
      consumptionBy: 'kwh',
      kwhMonthly: 480,
      tariff: 'doble',
      contractedKw: 5.7,
      puntaPct: 20,
      departmentId: 'rocha',
    })
    expect(applied.consumptionFrom).toBe('periodo')
    expect([...applied.fields].sort()).toEqual(['contractedKw', 'kwhMonthly', 'puntaPct', 'tariff'])
  })

  it('una factura ilegible deja el formulario como estaba', () => {
    const form = formWith({ consumptionBy: 'pesos', billUyu: 9_000 })
    expect(applyReadingToForm(form, reading())).toEqual({ fields: [], consumptionFrom: null })
    expect(form).toEqual(formWith({ consumptionBy: 'pesos', billUyu: 9_000 }))
  })

  it('los meses quedan editables sin tocar la lectura', () => {
    const monthlyKwh = Array.from({ length: 12 }, (_, i) => ({
      month: `2026-${String(i + 1).padStart(2, '0')}`,
      kwh: 300 + i,
    }))
    const form = defaultSolarForm()
    applyReadingToForm(form, reading({ monthlyKwh }))
    form.monthlyProfile![0] = 999
    expect(monthlyKwh[0]!.kwh).toBe(300)
  })
})

describe('el enlace', () => {
  it('ida y vuelta deja los mismos datos', () => {
    const form = formWith({
      kwhMonthly: 480,
      tariff: 'triple',
      phase: 'tri',
      departmentId: 'salto',
      orientation: 'NE',
      tiltDeg: 10,
      goal: 'cubrir',
      panels: 9,
      priceUsd: 8_500,
      priceIncludesIva: false,
      withLoan: true,
      loan: { ...defaultSolarForm().loan, currency: 'USD', teaPct: 0, months: 36, feePct: 4.5 },
      assumptions: { ...defaultSolarForm().assumptions, irpfPct: 0 },
    })
    expect(solarFormFromQuery(solarFormToQuery(form, 480))).toEqual(form)
  })

  it('no lleva el importe ni los meses, y redondea los kWh', () => {
    const form = formWith({
      consumptionBy: 'pesos',
      billUyu: 7_431,
      monthlyProfile: Array(12).fill(437),
    })
    const query = solarFormToQuery(form, 437)
    expect(query).toEqual({ kwh: '440' })
  })

  it('ignora lo que no conoce o está fuera de rango', () => {
    const query = { kwh: 'x', tarifa: 'gratis', paneles: '9999', techo: 'N', utm_source: 'a' }
    expect(solarFormFromQuery(query)).toEqual(defaultSolarForm())
    expect(hasSolarQuery({ utm_source: 'a' })).toBe(false)
    expect(hasSolarQuery({ kwh: '300' })).toBe(true)
  })
})

describe('las frases', () => {
  const headlineFor = (over: Parameters<typeof defaultSolarInputs>[0]) => {
    const input = defaultSolarInputs(over)
    const plan = recommendSolarPlan(input)
    return solarHeadline(input, plan, solarObstacles(input, plan), solarTariffSwitch(input, plan))
  }

  it('dice «No te conviene» con poco consumo y «Te conviene» con mucho y buen precio', () => {
    expect(headlineFor({ kwhMonthly: 150 }).title).toBe('No te conviene')
    expect(headlineFor({ kwhMonthly: 230 }).title).toBe('No te conviene')
    expect(headlineFor({ kwhMonthly: 900, priceUsd: 7_500 }).title).toBe('Te conviene')
  })

  it('si conviene sólo contra la tarifa cara, manda a cambiar de tarifa primero', () => {
    const headline = headlineFor({ kwhMonthly: 500 })
    expect(headline).toMatchObject({ tone: 'warning', title: 'Primero cambiá de tarifa' })
    expect(headline.body).toContain('7 paneles')
    expect(headlineFor({ kwhMonthly: 1_100 }).title).toBe('Primero cambiá de tarifa')
    // Con los precios de 2027, 900 kWh se recuperan en menos de 10 años también desde la Triple.
    expect(headlineFor({ kwhMonthly: 900 }).title).toBe('Te conviene')
  })

  it('nombra el cambio de tarifa sólo cuando mueve la factura', () => {
    const change = { tariff: 'triple', monthlySaving: 1_000, paybackYears: 13 } as const
    expect(solarTariffTip(change, 'conviene', 25)).toContain('se recuperan en 13 años')
    expect(solarTariffTip(change, 'no', 25)).not.toContain('se recuperan')
    expect(solarTariffTip({ ...change, monthlySaving: 40 }, 'conviene', 25)).toBe('')
  })

  it('un sistema que UTE no habilitaría se dice antes que el ahorro', () => {
    const headline = headlineFor({ kwhMonthly: 900, panels: 40 })
    expect(headline).toMatchObject({ tone: 'error', title: 'Ese sistema es demasiado grande' })
    expect(headline.body).toContain('UTE')
  })

  it('escribe los años como se dicen', () => {
    expect(solarYears(null, 25)).toBe('más de 25 años')
    expect(solarYears(0.4, 25)).toBe('menos de 1 año')
    expect(solarYears(1.02, 25)).toBe('1 año')
    expect(solarYears(10.44, 25)).toBe('10,4 años')
  })

  it('cada límite tiene su texto, entre o no entre', () => {
    for (const panels of [2, 40]) {
      const input = defaultSolarInputs({ kwhMonthly: 700, panels })
      const plan = evaluateSolarPlan(input, panels)
      for (const obstacle of solarObstacles(input, plan)) {
        const check = solarCheck(obstacle, input, plan)
        expect(check.ok).toBe(panels === 2)
        expect(check.title).not.toMatch(/undefined|NaN/)
        expect(check.body).not.toMatch(/undefined|NaN/)
      }
    }
  })

  it('cada objetivo y cada «qué pasa si» tiene texto', () => {
    expect(SOLAR_GOALS.map(g => g.id)).toEqual([
      'ahorro',
      'gastar-menos',
      'cubrir',
      'potencia-actual',
    ])
    expect(Object.values(SOLAR_WHAT_IF_LABELS).every(Boolean)).toBe(true)
  })
})

describe('la factura con un sistema que la encarece', () => {
  it('dice que sube y cuánto de más, nunca un ahorro negativo', () => {
    expect(solarBillChange(4000, -231).label).toBe('Pagás de más por mes')
    expect(solarBillChange(4000, -231).value).not.toContain('-')
    expect(solarBillChange(4000, -231).note).toMatch(/^La factura sube de .*4\.000.* a .*4\.231/)
  })

  it('con ahorro sigue igual', () => {
    expect(solarBillChange(4000, 1500).label).toBe('Ahorro por mes')
    expect(solarBillChange(4000, 1500).note).toMatch(/^La factura baja de .*4\.000.* a .*2\.500/)
  })
})
