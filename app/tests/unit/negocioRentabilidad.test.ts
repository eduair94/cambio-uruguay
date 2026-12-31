import { describe, expect, it } from 'vitest'
import { FIGURES } from '../../utils/companyTypes'
import { NEGOCIO_COSTOS as C } from '../../utils/negocioCostos'
import { NEGOCIO_ECONOMIA, economiaOf } from '../../utils/negocioEconomia'
import {
  buyCase,
  type CaseContext,
  type CaseSetup,
  evaluateCase,
  limitsOf,
  monthOf,
  type RubroEconomia,
  setupOf,
  shopPrice,
  volumeOf,
} from '../../utils/negocioRentabilidad'
import { NEGOCIO_RUBROS } from '../../utils/negociosRubros'

const range = (mid: number) => ({ low: mid / 2, mid, high: mid * 2 })
/** Un rubro de números redondos: vende 500.000 sin IVA y la mitad es mercadería. */
const economia: RubroEconomia = {
  rubro: 'x',
  format: '',
  m2: range(50),
  sales: range(610_000),
  drivers: [],
  rampMonths: 6,
  vatRate: 22,
  goodsVatRate: 22,
  literalE: true,
  goodsPct: { low: 45, mid: 50, high: 55 },
  staff: [{ role: '', count: { low: 0, mid: 1, high: 3 }, nominalUyu: 40_000 }],
  owner: { role: '', payUyu: 50_000, feeUyu: null },
  professional: null,
  energyKwh: range(300),
  other: [{ what: '', monthlyUyu: 10_000 }],
  equipment: [],
  equipmentUsd: range(10_000),
  fitOutUsdM2: range(100),
  stockUsd: range(5_000),
  permitsUsd: range(1_000),
  permits: [],
  elasticity: 0.5,
  premises: '',
  sources: [],
  caveat: '',
}
const prices = {
  curve: [-0.25, 0] as [number, number],
  error: { sample: 900, typical: 31, low: 0.6, high: 1.8 },
}
const context: CaseContext = {
  economia,
  zone: { rent: { perM2: 600, sample: 9 }, sale: { perM2: 1500, sample: 9 }, income: 100 },
  cell: { count: 9, expected: 10 },
  prices: { rent: prices, sale: prices },
  usdUyu: 40,
}
const setup: CaseSetup = {
  m2: 50,
  salesUyu: 610_000,
  rentUyu: 30_000,
  staff: 1,
  goodsPct: 50,
  investmentUsd: 21_000,
  ownerIsProfessional: true,
}

describe('monthOf', () => {
  it('la cuenta cierra: ventas menos IVA menos costos es lo que queda', () => {
    const month = monthOf(economia, setup)
    expect(month.regime).toBe('general')
    expect(month.netUyu).toBeCloseTo(500_000)
    expect(month.costs.goods).toBeCloseTo(250_000)
    expect(month.costs.staff).toBeCloseTo(40_000 * C.employeeFactor)
    expect(month.costs.rent).toBeCloseTo(32_700)
    const costs = Object.values(month.costs).reduce((sum, cost) => sum + cost, 0)
    expect(month.takesUyu).toBeCloseTo(month.netUyu - costs)
    expect(month.profitUyu).toBeCloseTo(month.takesUyu - 50_000 * C.employeeTakeHome)
  })
  it('paga IRAE por lo que presume la DGI si es menos que lo real, y nunca menos que el mínimo', () => {
    // 6.000.000 por año sin IVA, todo adentro del primer tramo (1.000.000 de UI): se presume que gana 12 %.
    const rich = monthOf(economia, { ...setup, goodsPct: 10, staff: 0 })
    expect(rich.costs.taxes).toBeCloseTo(0.25 * (500_000 * 0.12 - C.ownerBps.aloneBaseUyu))
    expect(monthOf(economia, { ...setup, goodsPct: 75 }).costs.taxes).toBe(8_110)
  })
  it('vendiendo poco paga la cuota fija, y el IVA de la mercadería es un costo', () => {
    const small = { ...setup, salesUyu: 150_000, staff: 0 }
    const month = monthOf(economia, small)
    expect(month.regime).toBe('literalE')
    expect(month.costs.goods).toBeCloseTo(75_000)
    expect(month.costs.taxes).toBeCloseTo(150_000 * 0.033)
    expect(month.costs.ownerBps).toBe(C.ownerBps.aloneUyu)
    expect(monthOf({ ...economia, literalE: false }, small).regime).toBe('general')
    expect(monthOf(economia, { ...small, salesUyu: 172_000 }).regime).toBe('general')
  })
  it('la comisión de los pedidos por aplicación sale de la venta con IVA', () => {
    const sold = { ...economia, delivery: { sharePct: 40, commissionPct: 25 } }
    const month = monthOf(sold, setup)
    expect(month.costs.delivery).toBeCloseTo(61_000)
    const costs = Object.values(month.costs).reduce((sum, cost) => sum + cost, 0)
    expect(month.takesUyu).toBeCloseTo(month.netUyu - costs)
    expect(monthOf(economia, setup).costs.delivery).toBe(0)
    // Quien no descuenta IVA paga también el de la comisión.
    const small = monthOf(sold, { ...setup, salesUyu: 150_000, staff: 0 })
    expect(small.regime).toBe('literalE')
    expect(small.costs.delivery).toBeCloseTo(18_300)
  })
  it('un local que ya fue del rubro cuesta menos para abrir y deja lo mismo', () => {
    const ready = { ...economia, equipped: { fitOutUsdM2: 20, equipmentUsd: 4_000 } }
    const bare = setupOf({ ...context, economia: ready }, { m2: 50, salesUyu: 610_000 })
    const done = setupOf(
      { ...context, economia: ready },
      { m2: 50, salesUyu: 610_000, equipped: true }
    )
    expect(bare.investmentUsd).toBe(21_000)
    expect(done.investmentUsd).toBe(11_000)
    expect(monthOf(ready, done)).toEqual(monthOf(ready, bare))
    // El rubro que no lo distingue no cambia.
    expect(setupOf(context, { equipped: true }).investmentUsd).toBe(setupOf(context).investmentUsd)
  })
  it('un profesional contratado reemplaza al dueño o se suma a él', () => {
    const hiring = (replacesOwner: boolean) =>
      monthOf(
        {
          ...economia,
          professional: { title: '', monthlyUyu: 90_000, replacesOwner, usual: true },
        },
        { ...setup, ownerIsProfessional: false }
      )
    expect(hiring(true)).toMatchObject({ ownerPayUyu: 0, costs: { professional: 90_000 } })
    expect(hiring(false)).toMatchObject({ ownerPayUyu: 45_000, costs: { professional: 90_000 } })
  })
})

describe('setupOf', () => {
  it('donde hay lugar y más ingreso se vende más, con un local y un equipo más grandes', () => {
    const usual = setupOf(context)
    const better = setupOf({
      ...context,
      zone: { ...context.zone, income: 200 },
      cell: { count: 4, expected: 10 },
    })
    expect(better.salesUyu).toBeGreaterThan(usual.salesUyu * 1.4)
    expect(better.m2).toBeGreaterThan(usual.m2)
    expect(better.staff).toBeGreaterThan(usual.staff)
    expect(volumeOf({ count: 9, expected: 10 })).toBe(1)
  })
  it('con otro tamaño cambian el alquiler y la obra, salvo que también los haya dicho', () => {
    const usual = setupOf(context)
    const big = setupOf(context, { m2: 100 })
    expect(big.rentUyu / usual.rentUyu).toBeCloseTo(2 ** 0.75, 1)
    expect(big.investmentUsd).toBe(usual.investmentUsd + 5_000)
    expect(setupOf(context, { m2: 100, rentUyu: 1 }).rentUyu).toBe(1)
  })
  it('un local de 50 m² pide lo que dice la zona', () => {
    expect(shopPrice(600, prices, 50)).toBeCloseTo(30_000)
  })
})

describe('evaluateCase', () => {
  const result = evaluateCase(context, setup)
  it('suma lo que hay que poner y en cuánto vuelve', () => {
    const { entry, month } = result
    expect(entry.signingUsd).toBe(1_500)
    expect(entry.rampUsd).toBeGreaterThan(0)
    expect(entry.totalUsd).toBeCloseTo(21_000 + 1_500 + entry.rampUsd)
    expect(result.paybackMonths).toBeCloseTo((entry.totalUsd * 40) / month.profitUyu)
    expect(result.roiPct).toBeCloseTo(1200 / result.paybackMonths!)
  })
  it('el rango contiene al caso, y con un alquiler peor baja la chance', () => {
    expect(result.profitRange.low).toBeLessThan(result.month.profitUyu)
    expect(result.profitRange.high).toBeGreaterThan(result.month.profitUyu)
    for (const { low, high } of result.drivers) expect(low).toBeLessThan(high)
    const worse = evaluateCase(context, { ...setup, rentUyu: 120_000 })
    expect(worse.chance).toBeLessThan(result.chance)
    expect(worse.paybackMonths).toBeNull()
  })
  it('un alquiler que ya se sabe no agrega dudas', () => {
    const known = evaluateCase(context, setup, true)
    expect(known.month).toEqual(result.month)
    expect(known.drivers.map(({ key }) => key)).not.toContain('rent')
    expect(known.profitRange.low).toBeGreaterThan(result.profitRange.low)
  })
  it('a quien pierde vendiendo más que el tope de Literal E no le dice que venda menos', () => {
    const cheap = { ...economia, owner: { ...economia.owner, payUyu: 12_000 } }
    const above = { ...setup, salesUyu: 175_000, staff: 0 }
    expect(monthOf(cheap, { ...above, salesUyu: 171_000 }).profitUyu).toBeGreaterThan(0)
    expect(monthOf(cheap, above).profitUyu).toBeLessThan(0)
    const { breakEvenUyu } = limitsOf(cheap, above)
    expect(breakEvenUyu).toBeGreaterThan(175_000)
    expect(monthOf(cheap, { ...above, salesUyu: breakEvenUyu! }).profitUyu).toBeCloseTo(0, -1)
  })
  it('en el punto de equilibrio y con el alquiler máximo la ganancia es cero', () => {
    const { breakEvenUyu, maxRentUyu } = limitsOf(economia, setup)
    expect(monthOf(economia, { ...setup, salesUyu: breakEvenUyu! }).profitUyu).toBeCloseTo(0, -1)
    expect(monthOf(economia, { ...setup, rentUyu: maxRentUyu }).profitUyu).toBeCloseTo(0, -1)
    expect(limitsOf(economia, { ...setup, goodsPct: 120 })).toEqual({
      breakEvenUyu: null,
      maxRentUyu: 0,
    })
  })
  it('comprar rinde lo que se ahorra de alquiler, menos los gastos del dueño', () => {
    const buy = buyCase(context, setup, result)!
    expect(buy.priceUsd).toBe(75_000)
    expect(buy.yieldPct).toBeCloseTo((100 * (9_810 - 900)) / 81_750)
    // El mes de quien compró es el mismo con los gastos del local en lugar del alquiler, y paga su impuesto.
    expect(buy.month).toEqual(monthOf(economia, buy.setup))
    expect((buy.month.costs.rent * 12) / context.usdUyu).toBeCloseTo(buy.yearlyUsd)
    // Lo que se ahorra de alquiler no queda entero: con menos gastos se paga más impuesto.
    const kept = [40, 55, 70, 80].map(goodsPct => {
      const big = { ...setup, salesUyu: 1_500_000, goodsPct }
      const rented = evaluateCase(context, big)
      const bought = buyCase(context, big, rented)!
      const saved = rented.month.costs.rent - bought.month.costs.rent
      return (bought.month.takesUyu - rented.month.takesUyu) / saved
    })
    expect(Math.max(...kept)).toBeLessThanOrEqual(1.000001)
    expect(Math.min(...kept)).toBeLessThan(0.95)
    expect(buyCase({ ...context, zone: { ...context.zone, sale: null } }, setup, result)).toBeNull()
  })
})

describe('las fichas de los rubros', () => {
  it('hay una por rubro del directorio', () => {
    expect(NEGOCIO_RUBROS.map(({ key }) => key).filter(key => !economiaOf(key))).toEqual([])
    expect(NEGOCIO_ECONOMIA).toHaveLength(NEGOCIO_RUBROS.length)
  })
  it.each(NEGOCIO_ECONOMIA.map(one => [one.rubro, one] as const))('%s es coherente', (_, one) => {
    const ranges = [
      one.m2,
      one.sales,
      one.goodsPct,
      one.energyKwh,
      one.equipmentUsd,
      one.fitOutUsdM2,
      one.stockUsd,
      one.permitsUsd,
      ...one.staff.map(({ count }) => count),
    ]
    for (const { low, mid, high } of ranges) {
      expect(low).toBeLessThanOrEqual(mid)
      expect(mid).toBeLessThanOrEqual(high)
    }
    // Lo que vende es la suma de lo que dice que vende.
    const sold = one.drivers.reduce((sum, { ticketUyu, units }) => sum + ticketUyu * units, 0)
    expect(sold / one.sales.mid).toBeGreaterThan(0.9)
    expect(sold / one.sales.mid).toBeLessThan(1.1)
    expect(one.sources.length).toBeGreaterThan(2)
    expect(one.permits.length).toBeGreaterThan(1)
    for (const { url } of [...one.sources, ...one.permits]) expect(url).toMatch(/^https?:\/\//)
  })
})

it('los topes de 2027 salen de los de 2026 de companyTypes', () => {
  // El tope son 305.000 UI: en 2027, a la del 31/12/2026.
  expect(C.literalE.capUyu).toBeCloseTo(305_000 * C.uiUyu, -1)
  expect(C.literalE.capUyu / FIGURES.topeLiteralEUyu.value).toBeCloseTo(1.05, 1)
  expect(C.literalE.quotaUyu / FIGURES.ivaMinimo.value).toBeCloseTo(1.05, 1)
  expect(C.ownerBps.aloneUyu).toBe(FIGURES.bpsUnipersonalPleno.value)
})
