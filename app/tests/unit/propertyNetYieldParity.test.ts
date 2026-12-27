// The net yield that orders the opportunities is computed by the job (classes/propertyyield/net.ts) and
// the ficha's calculator opens with the same assumptions: the two must say the same.
import { describe, expect, it } from 'vitest'
import { NET_ASSUMPTIONS, netYieldPct } from '../../../classes/propertyyield/net'
import {
  annualReturn,
  DEFAULT_ASSUMPTIONS,
  IRPF_WITHHOLDING_RATE,
} from '../../utils/propertyRentability'

const HOMES = [
  { priceUsd: 119_900, rentUsd: 640, expensesUsd: 87.4, summerMarket: false },
  { priceUsd: 265_000, rentUsd: 1150, expensesUsd: null, summerMarket: false },
  { priceUsd: 410_000, rentUsd: 1500, expensesUsd: 310, summerMarket: true },
]

describe('the net yield of the job and of the ficha', () => {
  it.each(HOMES)('is the same for US$ $priceUsd', home => {
    const ficha = annualReturn({
      priceUsd: home.priceUsd,
      monthlyRentUsd: home.rentUsd,
      expensesUsd: Math.round(home.expensesUsd ?? 0),
      vacancyMonths: home.summerMarket
        ? DEFAULT_ASSUMPTIONS.summerMarketVacancyMonths
        : DEFAULT_ASSUMPTIONS.vacancyMonths,
      purchaseCostsPct: DEFAULT_ASSUMPTIONS.purchaseCostsPct,
      adminPct: DEFAULT_ASSUMPTIONS.adminPct,
      maintenancePct: DEFAULT_ASSUMPTIONS.maintenancePct,
      taxMode: DEFAULT_ASSUMPTIONS.taxMode,
      propertyTaxesUsd: 0,
    })
    // The calculator rounds each amount to the dollar.
    expect(netYieldPct(home)).toBeCloseTo(ficha.netPct, 2)
  })

  it('starts from the same assumptions', () => {
    expect(NET_ASSUMPTIONS).toEqual({
      purchaseCostsPct: DEFAULT_ASSUMPTIONS.purchaseCostsPct,
      vacancyMonths: DEFAULT_ASSUMPTIONS.vacancyMonths,
      summerMarketVacancyMonths: DEFAULT_ASSUMPTIONS.summerMarketVacancyMonths,
      maintenancePct: DEFAULT_ASSUMPTIONS.maintenancePct,
      withholdingRate: IRPF_WITHHOLDING_RATE,
    })
  })
})
