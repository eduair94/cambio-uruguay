import { describe, expect, it } from 'vitest'
import {
  checkUteBillReading,
  emptyUteBillReading,
  expectedUteBillTotal,
  missingUteBillFields,
  sanitizeUteBillReading,
  uteBillMonths,
  uteBillReadingState,
  type UteBillReading,
} from '../../utils/uteBillReading'

// Facturas inventadas.
const bill = (changes: Partial<UteBillReading> = {}): UteBillReading => ({
  tariff: 'doble',
  contractedKw: 6,
  periodFrom: '2026-09-30',
  periodTo: '2026-10-31',
  kwhTotal: 1360,
  kwhPeak: 40,
  kwhFlat: 1320,
  kwhValley: null,
  totalUyu: null,
  monthlyKwh: [
    { month: '2026-09', kwh: 900 },
    { month: '2026-10', kwh: 1360 },
  ],
  ...changes,
})
/** La misma factura con el importe que sale de las tarifas. */
const priced = (changes: Partial<UteBillReading> = {}, factor = 1) => {
  const reading = bill(changes)
  return { ...reading, totalUyu: Math.round(expectedUteBillTotal(reading)! * factor) }
}

describe('sanitizeUteBillReading', () => {
  it('deja sólo las diez claves del contrato', () => {
    const out = sanitizeUteBillReading({
      ...bill(),
      nombre: 'Fulana Inventada',
      cuenta: '9990001112',
      monthlyKwh: [{ month: '2026-10', kwh: 10, titular: 'Fulana Inventada' }],
    })
    expect(Object.keys(out).sort()).toEqual(Object.keys(emptyUteBillReading()).sort())
    expect(out.monthlyKwh).toEqual([{ month: '2026-10', kwh: 10 }])
  })

  it.each([null, undefined, 'Fulana', 7, [], { tariff: 'social' }])('%j da una vacía', input =>
    expect(sanitizeUteBillReading(input)).toEqual(emptyUteBillReading())
  )

  it('descarta lo que está fuera de rango o no es un número', () => {
    const out = sanitizeUteBillReading({
      ...bill(),
      contractedKw: 9990001112,
      kwhTotal: -5,
      kwhPeak: '40',
      kwhFlat: Number.NaN,
      totalUyu: Number.POSITIVE_INFINITY,
    })
    expect(out).toMatchObject({
      contractedKw: null,
      kwhTotal: null,
      kwhPeak: null,
      kwhFlat: null,
      totalUyu: null,
    })
  })

  it('una fecha que no existe o un período al revés no pasan', () => {
    expect(sanitizeUteBillReading({ periodFrom: '2026-02-30' }).periodFrom).toBeNull()
    expect(sanitizeUteBillReading({ periodTo: '31/10/2026' }).periodTo).toBeNull()
    expect(
      sanitizeUteBillReading({ periodFrom: '2026-10-31', periodTo: '2026-09-30' })
    ).toMatchObject({ periodFrom: null, periodTo: null })
  })

  it('las franjas que la tarifa no tiene quedan en null', () => {
    const bands = { kwhPeak: 1, kwhFlat: 2, kwhValley: 3 }
    expect(sanitizeUteBillReading({ tariff: 'simple', ...bands })).toMatchObject({
      kwhPeak: null,
      kwhFlat: null,
      kwhValley: null,
    })
    expect(sanitizeUteBillReading({ tariff: 'doble', ...bands })).toMatchObject({
      kwhFlat: 2,
      kwhValley: null,
    })
    expect(sanitizeUteBillReading({ tariff: 'triple', ...bands })).toMatchObject(bands)
  })

  it('el historial sale ordenado, sin meses repetidos ni inválidos, y con tope', () => {
    const rows = Array.from({ length: 30 }, (_item, i) => ({
      month: new Date(Date.UTC(2024, 29 - i, 1)).toISOString().slice(0, 7),
      kwh: i,
    }))
    const { monthlyKwh } = sanitizeUteBillReading({
      monthlyKwh: [...rows, rows[0], { month: '2026-13', kwh: 1 }, null, { month: '2026-01' }],
    })
    expect(monthlyKwh).toHaveLength(24)
    expect(monthlyKwh.at(-1)!.month).toBe('2026-06')
    expect([...monthlyKwh].sort((a, b) => a.month.localeCompare(b.month))).toEqual(monthlyKwh)
  })
})

describe('checkUteBillReading', () => {
  const doubts = (reading: UteBillReading) =>
    checkUteBillReading(reading).map(({ field, reason }) => `${field}:${reason}`)

  it.each([
    ['doble', bill()],
    ['simple', bill({ tariff: 'simple', contractedKw: 3.7, kwhPeak: null, kwhFlat: null })],
    ['triple', bill({ tariff: 'triple', kwhPeak: 200, kwhFlat: 700, kwhValley: 460 })],
  ])('una factura %s que cierra no tiene dudas', (_name, reading) => {
    const complete = { ...reading, totalUyu: expectedUteBillTotal(reading) }
    expect(doubts(complete)).toEqual([])
    expect(uteBillReadingState(complete)).toBe('complete')
  })

  it('franjas que no suman el total', () => {
    expect(doubts(bill({ kwhPeak: 400 }))).toEqual([
      'kwhTotal:bands-sum',
      'kwhPeak:bands-sum',
      'kwhFlat:bands-sum',
    ])
  })

  it('falta una franja', () => {
    expect(doubts(bill({ kwhPeak: null }))).toEqual(['kwhPeak:missing-band'])
  })

  it('un importe que no sale de la tarifa: leyó otro número o sumó deuda anterior', () => {
    expect(doubts(priced())).toEqual([])
    expect(doubts(priced({}, 1.1))).toEqual([])
    expect(doubts(priced({}, 1.5))).toEqual(['totalUyu:amount'])
    expect(doubts(priced({}, 0.1))).toEqual(['totalUyu:amount'])
  })

  it('acepta el importe con la bonificación del 40 % sólo si el consumo la permite', () => {
    const small: Partial<UteBillReading> = {
      tariff: 'simple',
      contractedKw: 3.3,
      kwhTotal: 200,
      kwhPeak: null,
      kwhFlat: null,
      monthlyKwh: [],
    }
    expect(doubts(priced(small, 0.6))).toEqual([])
    expect(doubts(priced({}, 0.6))).toEqual(['totalUyu:amount'])
  })

  it('una factura de otro año puede salir algo menos', () => {
    const old = { periodFrom: '2024-09-30', periodTo: '2024-10-31', monthlyKwh: [] }
    expect(doubts(priced(old, 0.8))).toEqual([])
    expect(doubts(priced({}, 0.8))).toEqual(['totalUyu:amount'])
  })

  it('período, potencia e historial', () => {
    expect(doubts(bill({ periodFrom: '2026-08-31' }))).toEqual(['periodTo:period-length'])
    expect(doubts(bill({ contractedKw: 45 }))).toEqual(['contractedKw:tariff-power'])
    expect(doubts(bill({ monthlyKwh: [{ month: '2026-10', kwh: 700 }] }))).toEqual([
      'monthlyKwh:history',
    ])
  })
})

describe('el estado de una lectura', () => {
  it('vacía, parcial y qué falta', () => {
    expect(uteBillReadingState(emptyUteBillReading())).toBe('empty')
    expect(uteBillReadingState({ ...emptyUteBillReading(), tariff: 'doble' })).toBe('empty')
    const partial = { ...emptyUteBillReading(), tariff: 'triple' as const, kwhTotal: 300 }
    expect(uteBillReadingState(partial)).toBe('partial')
    expect(missingUteBillFields(partial)).toEqual([
      'contractedKw',
      'periodFrom',
      'periodTo',
      'kwhPeak',
      'kwhFlat',
      'kwhValley',
      'totalUyu',
    ])
  })
})

it('uteBillMonths: el último año, hasta el mes de la factura', () => {
  const months = uteBillMonths('2026-02-28')
  expect(months).toHaveLength(12)
  expect([months[0], months.at(-1)]).toEqual(['2025-03', '2026-02'])
})
