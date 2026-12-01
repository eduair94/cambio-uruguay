// La proyección del informe del mercado de motos (`utils/motosReport.ts`), que es lo único que
// separa `motomarketsnapshots` de `/motos-usadas-uruguay/mercado`.
//
// Lo que se vigila es lo que se rompe en silencio: un informe a medio calcular que tira la página
// abajo, un campo que el job todavía no escribe y llega `undefined`, una mediana en 0 publicada
// como si fuera un precio, una fila `sin-dato` filtrada (la ausencia del dato se declara, no se
// reparte entre los demás tramos) y una pendiente de depreciación calculada sobre un solo año.

import { describe, expect, it } from 'vitest'
import {
  MOTO_REPORT_PATH,
  motoMarketReportOf,
  motoReportDepreciationEdges,
  motoReportPercent,
} from '../../utils/motosReport'

/** Un informe mínimo pero válido, con la forma que escribe `classes/motos/report.ts`. */
const report = () => ({
  generatedAt: '2026-12-01T09:00:00.000Z',
  usdUyu: 40.1,
  adverts: 1200,
  brands: [
    { slug: 'yamaha', name: 'Yamaha', adverts: 300, medianUsd: 2600 },
    { slug: 'honda', name: 'Honda', adverts: 250, medianUsd: 2400 },
  ],
  displacements: [
    { band: 'hasta-125', label: 'Hasta 125 cc', adverts: 700, medianUsd: 1400 },
    { band: 'sin-dato', label: 'Sin cilindrada declarada', adverts: 120, medianUsd: null },
  ],
  types: [
    { type: 'scooter', adverts: 400 },
    { type: 'sin-dato', adverts: 90 },
  ],
  fuels: [
    { fuel: 'nafta', adverts: 1100 },
    { fuel: 'electrica', adverts: 35 },
  ],
  sellers: [
    { sellerType: 'dealer', adverts: 500, medianUsd: 2700 },
    { sellerType: 'private', adverts: 600, medianUsd: 2100 },
  ],
  depreciation: [
    {
      slug: 'yamaha-fz',
      brand: 'Yamaha',
      model: 'FZ',
      adverts: 40,
      annualDrop: 0.07,
      points: [
        { year: 2018, adverts: 10, medianUsd: 2000 },
        { year: 2022, adverts: 12, medianUsd: 2800 },
      ],
    },
  ],
  budgets: [
    {
      maxUsd: 2000,
      adverts: 500,
      models: [{ slug: 'honda-wave', brand: 'Honda', model: 'Wave', adverts: 60 }],
    },
  ],
  caveats: ['Mide oferta, no ventas.', '   '],
})

describe('la ruta', () => {
  it('es la que la página declara como canónica', () => {
    expect(MOTO_REPORT_PATH).toBe('/motos-usadas-uruguay/mercado')
  })
})

describe('motoMarketReportOf', () => {
  it('proyecta el informe entero', () => {
    const value = motoMarketReportOf(report())
    expect(value).not.toBeNull()
    expect(value!.adverts).toBe(1200)
    expect(value!.usdUyu).toBe(40.1)
    expect(value!.brands).toHaveLength(2)
    expect(value!.types).toHaveLength(2)
    expect(value!.fuels).toHaveLength(2)
    expect(value!.sellers).toHaveLength(2)
    expect(value!.budgets[0]!.models[0]!.model).toBe('Wave')
    expect(value!.generatedAt).toBe('2026-12-01T09:00:00.000Z')
  })

  it('conserva la fila sin dato de cilindrada: la ausencia se declara', () => {
    const value = motoMarketReportOf(report())!
    expect(value.displacements.map(row => row.band)).toContain('sin-dato')
    // Y sin inventarle un precio: una mediana que el job no pudo calcular queda en null.
    expect(value.displacements.find(row => row.band === 'sin-dato')!.medianUsd).toBeNull()
    expect(value.types.map(row => row.type)).toContain('sin-dato')
  })

  it('devuelve null sin informe, sin avisos o con avisos que no son un número', () => {
    expect(motoMarketReportOf(null)).toBeNull()
    expect(motoMarketReportOf(undefined)).toBeNull()
    expect(motoMarketReportOf('informe')).toBeNull()
    expect(motoMarketReportOf({ ...report(), adverts: 0 })).toBeNull()
    expect(motoMarketReportOf({ ...report(), adverts: '1200' })).toBeNull()
    expect(motoMarketReportOf({ ...report(), adverts: Number.NaN })).toBeNull()
  })

  it('devuelve null si no quedó ninguna composición que dibujar', () => {
    expect(motoMarketReportOf({ adverts: 1200 })).toBeNull()
    expect(motoMarketReportOf({ adverts: 1200, brands: [], displacements: [] })).toBeNull()
  })

  it('sobrevive a un informe a medio calcular: lo que falta es una lista vacía', () => {
    const value = motoMarketReportOf({
      adverts: 10,
      brands: [{ slug: 'yamaha', name: 'Yamaha', adverts: 10, medianUsd: 2000 }],
    })!
    expect(value.displacements).toEqual([])
    expect(value.depreciation).toEqual([])
    expect(value.budgets).toEqual([])
    expect(value.caveats).toEqual([])
    expect(value.generatedAt).toBe('')
    expect(value.usdUyu).toBeNull()
  })

  it('nunca publica una mediana de cero como si fuera un precio', () => {
    const raw = report()
    raw.brands[0]!.medianUsd = 0
    const value = motoMarketReportOf(raw)!
    expect(value.brands[0]!.medianUsd).toBeNull()
  })

  it('descarta filas sin nombre y con cero avisos', () => {
    const raw = report()
    raw.brands.push({ slug: '', name: '', adverts: 5, medianUsd: 100 })
    raw.brands.push({ slug: 'suzuki', name: 'Suzuki', adverts: 0, medianUsd: 100 })
    expect(motoMarketReportOf(raw)!.brands.map(row => row.name)).toEqual(['Yamaha', 'Honda'])
  })

  it('no publica una depreciación con un solo año medido ni con pendiente cero', () => {
    const oneYear = report()
    oneYear.depreciation[0]!.points = [{ year: 2022, adverts: 12, medianUsd: 2800 }]
    expect(motoMarketReportOf(oneYear)!.depreciation).toEqual([])

    const flat = report()
    flat.depreciation[0]!.annualDrop = 0
    expect(motoMarketReportOf(flat)!.depreciation).toEqual([])
  })

  it('limpia los caveats vacíos y topea la lista', () => {
    expect(motoMarketReportOf(report())!.caveats).toEqual(['Mide oferta, no ventas.'])
    const many = { ...report(), caveats: Array.from({ length: 30 }, (_, i) => `nota ${i}`) }
    expect(motoMarketReportOf(many)!.caveats).toHaveLength(12)
  })
})

describe('motoReportDepreciationEdges', () => {
  const row = (model: string, annualDrop: number) => ({
    slug: model.toLowerCase(),
    brand: 'X',
    model,
    adverts: 10,
    annualDrop,
    points: [],
  })

  it('ordena por pendiente y no se fía del orden del job', () => {
    const { keeps, loses } = motoReportDepreciationEdges([
      row('Media', 0.08),
      row('Peor', 0.2),
      row('Mejor', 0.03),
    ])
    expect(keeps.map(r => r.model)).toEqual(['Mejor', 'Media', 'Peor'])
    expect(loses.map(r => r.model)).toEqual(['Peor', 'Media', 'Mejor'])
  })

  it('con lista vacía devuelve dos listas vacías', () => {
    expect(motoReportDepreciationEdges([])).toEqual({ keeps: [], loses: [] })
  })
})

describe('motoReportPercent', () => {
  it('escribe el porcentaje en formato uruguayo', () => {
    expect(motoReportPercent(0.583, 1)).toBe('58,3 %')
    expect(motoReportPercent(0.583, 0)).toBe('58 %')
  })

  it('no inventa un número cuando la fracción no es finita', () => {
    expect(motoReportPercent(Number.NaN)).toBe('—')
    expect(motoReportPercent(Number.POSITIVE_INFINITY)).toBe('—')
  })
})
