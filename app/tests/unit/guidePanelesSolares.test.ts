import { describe, expect, it } from 'vitest'
import {
  SOLAR_GUIDE_LOAN,
  SOLAR_GUIDE_ROWS,
  SOLAR_GUIDE_TRIPLE_YEARS,
  panelesSolaresGuide as guide,
} from '../../utils/guidePanelesSolares'
import { guides } from '../../utils/guides'
import { MARKET_LOAN_TEA } from '../../utils/solarAssumptions'
import {
  defaultSolarInputs,
  internalRateOfReturn,
  recommendSolarPlan,
  solarTariffSwitch,
} from '../../utils/solarCalculator'

const round = (value: number | null) => (value === null ? null : Number(value.toFixed(1)))

// Si esto falla después de cambiar una tarifa, un precio o una regla, la guía quedó vieja: el
// mensaje trae los números nuevos para `SOLAR_GUIDE_*`, y hay que releer el texto que los rodea.
describe('guía de paneles solares: los números son los de la calculadora', () => {
  it('la tabla por consumo', () => {
    const rows = SOLAR_GUIDE_ROWS.map(({ kwhMonthly }) => {
      const input = { ...defaultSolarInputs(), kwhMonthly }
      const plan = recommendSolarPlan(input)
      const change = solarTariffSwitch(input, plan)
      expect(change.tariff).toBe('triple')
      const extra = plan.cashFlow.map(y => (y.year ? y.net - change.monthlySaving * 12 : y.net))
      return {
        kwhMonthly,
        panels: plan.panels,
        priceUsd: plan.priceUsd,
        years: round(plan.paybackYears),
        returnPct: round(plan.irrPct),
        yearsAfterSwitch: round(change.paybackYears),
        returnAfterSwitchPct: round(internalRateOfReturn(extra)),
      }
    })
    expect(rows).toEqual(SOLAR_GUIDE_ROWS)
  })

  it('quien ya tiene la Triple', () => {
    for (const [kwh, years] of Object.entries(SOLAR_GUIDE_TRIPLE_YEARS)) {
      const input = { ...defaultSolarInputs(), kwhMonthly: Number(kwh), tariff: 'triple' as const }
      expect(round(recommendSolarPlan(input).paybackYears)).toBe(years)
    }
  })

  it('el ejemplo en cuotas y la parte que se usa en el momento', () => {
    const { kwhMonthly, months, installmentUyu, savingUyu, yearsAtPesoRate } = SOLAR_GUIDE_LOAN
    const plan = recommendSolarPlan({
      ...defaultSolarInputs(),
      kwhMonthly,
      loan: {
        financedPct: 100,
        teaPct: 0,
        ivaOnInterest: true,
        months,
        feePct: 0,
        currency: 'USD',
      },
    })
    expect(Math.round(plan.loan!.monthlyUyu)).toBe(installmentUyu)
    expect(Math.round(plan.monthlySaving)).toBe(savingUyu)
    const inPesos = recommendSolarPlan({
      ...defaultSolarInputs(),
      kwhMonthly,
      loan: {
        financedPct: 100,
        teaPct: MARKET_LOAN_TEA.UYU,
        ivaOnInterest: true,
        months,
        feePct: 0,
        currency: 'UYU',
      },
    })
    expect(round(inPesos.paybackYears)).toBe(yearsAtPesoRate)
    const share = plan.firstYear.selfUsed / plan.firstYear.generation
    expect(share).toBeGreaterThan(0.25)
    expect(share).toBeLessThan(0.35)
  })

  it('está en el catálogo y muestra la peor fila sin adornarla', () => {
    expect(guides.some(g => g.slug === guide.slug)).toBe(true)
    expect(guide.sections[0]!.table!.rows[0]!.at(-1)).toBe('más de 25 años, pierde plata')
  })
})
