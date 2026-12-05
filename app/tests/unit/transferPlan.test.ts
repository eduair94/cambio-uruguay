import { describe, expect, it } from 'vitest'
import { parseMonthlyUsd } from '~/utils/itauPrexCopy'
import {
  commonTransferArrival,
  partsLabel,
  planFor,
  PLAN_MAX_USD,
  splitEqual,
  transferPlan,
} from '~/utils/transferPlan'

describe('splitEqual', () => {
  it('partes iguales, enteras, sin pasar el tope', () => {
    expect(splitEqual(2000, 500)).toEqual([500, 500, 500, 500])
    expect(splitEqual(1020, 500)).toEqual([340, 340, 340])
    expect(splitEqual(1001, 500)).toEqual([334, 334, 333])
    expect(splitEqual(81580, 22000)).toEqual([20395, 20395, 20395, 20395])
    expect(splitEqual(300, 500)).toEqual([300])
    expect(splitEqual(0, 500)).toEqual([])
  })

  it('un monto con decimales se reparte en enteros que suman el redondeo', () => {
    const p = splitEqual(1000.6, 500)
    expect(p.reduce((a, b) => a + b, 0)).toBe(1001)
    expect(p.every(Number.isInteger)).toBe(true)
    expect(Math.max(...p)).toBeLessThanOrEqual(500)
  })
})

describe('transferPlan', () => {
  it('vender US$ 2.000: 4 de US$ 500, $ 81.580, 4 de $ 20.395, 8 transferencias, 9 minutos', () => {
    const p = transferPlan('vender', 2000, 40.79)!
    expect(p.days).toHaveLength(1)
    expect(p.days[0].outbound).toEqual({ currency: 'USD', parts: [500, 500, 500, 500] })
    expect(p.days[0].exchange).toEqual({ from: 2000, to: 81580 })
    expect(p.days[0].back).toEqual({ currency: 'UYU', parts: [20395, 20395, 20395, 20395] })
    expect(p.transfers).toBe(8)
    expect(p.minutes).toBe(9)
    expect(p.commonOffer).toBe('single')
    expect(p.pesosLoadNotice).toBeNull()
  })

  it('vender US$ 25.000 se parte en 3 días de hasta US$ 10.000', () => {
    const p = transferPlan('vender', 25000, 40.79)!
    expect(p.days.map(d => d.exchange.from)).toEqual([8334, 8333, 8333])
    expect(p.minutes).toBe(p.transfers + 3)
  })

  it('comprar US$ 2.000: 4 de $ 20.805 a la ida y 4 de US$ 500 a la vuelta, sin días', () => {
    const p = transferPlan('comprar', 2000, 41.61)!
    expect(p.days).toHaveLength(1)
    expect(p.days[0].outbound).toEqual({ currency: 'UYU', parts: [20805, 20805, 20805, 20805] })
    expect(p.days[0].exchange).toEqual({ from: 83220, to: 2000 })
    expect(p.days[0].back).toEqual({ currency: 'USD', parts: [500, 500, 500, 500] })
    expect(p.pesosLoadNotice).toBeNull()
  })

  it('comprar más de US$ 10.000: un solo día y la frase de «no aclara»', () => {
    const p = transferPlan('comprar', 12000, 41.61)!
    expect(p.days).toHaveLength(1)
    expect(p.pesosLoadNotice).toMatch(/no aclara/)
    expect(p.pesosLoadNotice).toMatch(/\$\s416\.100/)
  })

  it('un monto bajo el tope va en una transferencia por tramo y no ofrece la común', () => {
    const p = transferPlan('vender', 300, 40.79)!
    expect(p.transfers).toBe(2)
    expect(p.commonOffer).toBeNull()
  })

  it('sin monto o sin tasa no hay plan', () => {
    expect(transferPlan('vender', 0, 40.79)).toBeNull()
    expect(transferPlan('comprar', 2000, null)).toBeNull()
  })
})

describe('commonTransferArrival', () => {
  it('viernes 15 h llega hoy; 17 h, el lunes; víspera de Navidad, después del feriado', () => {
    expect(commonTransferArrival(new Date('2026-12-04T18:00:00Z'))).toEqual({ kind: 'today' })
    expect(commonTransferArrival(new Date('2026-12-04T20:00:00Z'))).toEqual({
      kind: 'next',
      iso: '2026-12-07',
      label: 'el lunes 7/12',
    })
    expect(commonTransferArrival(new Date('2026-12-24T20:00:00Z'))).toMatchObject({
      iso: '2026-12-28',
    })
  })

  it('sábado de mañana: el lunes', () => {
    expect(commonTransferArrival(new Date('2026-12-05T13:00:00Z'))).toMatchObject({
      label: 'el lunes 7/12',
    })
  })

  it('31/12 a las 17 h: el 1/1 es feriado, llega el primer hábil de 2027', () => {
    expect(commonTransferArrival(new Date('2026-12-31T20:00:00Z'))).toMatchObject({
      iso: '2027-01-04',
    })
  })

  it('la hora es la de Montevideo, no la del reloj del sistema', () => {
    // 02:00 UTC del sábado = viernes 23 h en Montevideo: ya pasó el corte, llega el lunes.
    expect(commonTransferArrival(new Date('2026-12-05T02:00:00Z'))).toMatchObject({
      iso: '2026-12-07',
    })
  })
})

describe('partsLabel', () => {
  const flat = (s: string) => s.replace(/\s/g, ' ')
  it('agrupa las partes iguales', () => {
    expect(flat(partsLabel({ currency: 'USD', parts: [500, 500, 500, 500] }))).toBe('4 × US$ 500')
    expect(flat(partsLabel({ currency: 'USD', parts: [334, 334, 333] }))).toBe(
      '2 × US$ 334 y 1 × US$ 333'
    )
    expect(flat(partsLabel({ currency: 'UYU', parts: [20395, 20395] }))).toBe('2 × $ 20.395')
  })

  it('una sola parte se dice como una transferencia', () => {
    expect(flat(partsLabel({ currency: 'USD', parts: [300] }))).toBe('una de US$ 300')
  })
})

describe('planFor', () => {
  const R = { itauBuy: 39.9, itauSell: 42.5, prexBuy: 40.79, prexSell: 41.61 }

  it('sólo hay plan si hoy conviene en esa dirección', () => {
    expect(planFor('vender', R, 2000)).not.toBeNull()
    expect(planFor('comprar', R, 2000)).not.toBeNull()
    // Sin la pizarra de Itaú no hay cuenta, y sin cuenta no hay plan.
    expect(planFor('comprar', { ...R, itauSell: null }, 2000)).toBeNull()
    // El día que Prex está peor, la página no da instrucciones para hacerlo igual.
    expect(planFor('vender', { ...R, prexBuy: 39 }, 2000)).toBeNull()
  })

  it('«1.000,5» escrito en el campo llega al plan en partes enteras', () => {
    const p = planFor('vender', R, parseMonthlyUsd('1.000,5'))!
    expect(p.days[0].outbound.parts).toEqual([334, 334, 333])
  })
})

describe('la transferencia común y los topes de Prex', () => {
  it('vender en varios días: la común se ofrece por día, nunca por el total', () => {
    expect(transferPlan('vender', 25000, 40.79)!.commonOffer).toBe('perDay')
  })

  it('comprar por encima del tope diario de Prex: no se ofrece mandar todo junto', () => {
    expect(transferPlan('comprar', 12000, 41.61)!.commonOffer).toBeNull()
  })
})

describe('montos fuera de escala', () => {
  it('por encima del máximo no se arma plan, y un número absurdo no rompe nada', () => {
    expect(transferPlan('vender', PLAN_MAX_USD, 40.79)).not.toBeNull()
    expect(transferPlan('vender', PLAN_MAX_USD + 1, 40.79)).toBeNull()
    expect(transferPlan('comprar', 1e300, 41.61)).toBeNull()
    expect(splitEqual(1e300, 500)).toEqual([])
    expect(splitEqual(Number.POSITIVE_INFINITY, 500)).toEqual([])
  })
})
