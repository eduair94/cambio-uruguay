import { describe, expect, it } from 'vitest'
import * as backend from '../../../classes/utebill/reading'
import * as app from '../../utils/uteBillReading'

// El backend no puede importar `app/`, así que la lista de permitidos está dos veces. Si una cambia y
// la otra no, la API contestaría algo que el app descarta, o dejaría salir algo de más.
const CORPUS: unknown[] = [
  null,
  'texto',
  {},
  {
    tariff: 'doble',
    contractedKw: 6,
    periodFrom: '2026-09-30',
    periodTo: '2026-10-31',
    kwhTotal: 1360.456,
    kwhPeak: 40,
    kwhFlat: 1320,
    kwhValley: 9,
    totalUyu: 9353,
    monthlyKwh: [
      { month: '2026-10', kwh: 1360, titular: 'Fulana Inventada' },
      { month: '2026-09', kwh: 900 },
    ],
    nombre: 'Fulana Inventada',
  },
  { tariff: 'simple', contractedKw: 0.4, kwhPeak: 1, kwhTotal: 30_001, totalUyu: 1_000_001 },
  { tariff: 'triple', kwhValley: 5, periodFrom: '2026-02-30', periodTo: '1999-01-01' },
  { periodFrom: '2026-10-31', periodTo: '2026-10-31', kwhTotal: '300', monthlyKwh: 'no' },
  { monthlyKwh: Array.from({ length: 40 }, (_v, i) => ({ month: `20${10 + i}-01`, kwh: i })) },
]

describe('la lectura de la factura: backend y app', () => {
  it('usan los mismos topes', () => expect(backend.UTE_BILL_MAX).toEqual(app.UTE_BILL_MAX))
  it.each(CORPUS.map((input, i) => [i, input]))('caso %i: contestan lo mismo', (_i, input) =>
    expect(backend.sanitizeUteBillReading(input)).toEqual(app.sanitizeUteBillReading(input))
  )
})
