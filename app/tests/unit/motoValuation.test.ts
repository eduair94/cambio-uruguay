import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  estimateMotoValue,
  MOTO_VALUATION_FALLBACK,
  MOTO_VALUATION_FAQ,
  MOTO_VALUATION_MAX_KM_ADJUSTMENT,
  motoAppraisalQueryParams,
  motoValuationAccuracy,
  motoValuationClean,
  motoValuationCoefficients,
  motoValuationOptions,
  motoValuationPosition,
  motoValuationTrustedKm,
  motoValuationYearWeight,
  motoWeightedQuantile,
  normalizeMotoAppraisalQuery,
  type MotoValuationCoefficients,
  type MotoValuationRow,
} from '../../utils/motoValuation'

const NOW = 2026
let serial = 0
function row(overrides: Partial<MotoValuationRow> = {}): MotoValuationRow {
  serial += 1
  return {
    key: `ml-MLU${serial}`,
    brand: 'Yamaha',
    brandSlug: 'yamaha',
    model: 'YBR 125',
    modelSlug: 'ybr-125',
    marketSlug: 'yamaha-ybr-125',
    title: `Yamaha YBR 125 ${serial}`,
    year: 2020,
    km: 20_000,
    price: 1_500,
    currency: 'USD',
    priceUsd: 1_500,
    currencyInferred: false,
    displacement: 125,
    fuel: 'nafta',
    sellerType: 'private',
    picture: null,
    department: 'Montevideo',
    flags: [],
    risks: [],
    ...overrides,
  }
}

/** Sin corrección: los comparables valen lo que piden, y el test mira sólo la selección. */
const FLAT: MotoValuationCoefficients = {
  annualDrop: 0,
  perTenThousandKm: 0,
  rows: 0,
  measured: false,
}
const request = (overrides: Partial<Parameters<typeof estimateMotoValue>[1]> = {}) => ({
  brandSlug: 'yamaha',
  modelSlug: 'ybr-125' as string | null,
  displacement: null as number | null,
  electric: false,
  year: 2020,
  km: 20_000 as number | null,
  ...overrides,
})

describe('qué avisos valen como «el mercado»', () => {
  it('deja afuera riesgo declarado, marcas, moneda deducida y precios vacíos', () => {
    expect(motoValuationClean(row())).toBe(true)
    expect(motoValuationClean(row({ risks: [{ category: 'deuda' }] }))).toBe(false)
    expect(motoValuationClean(row({ flags: ['damaged'] }))).toBe(false)
    expect(motoValuationClean(row({ currencyInferred: true }))).toBe(false)
    expect(motoValuationClean(row({ priceUsd: 0 }))).toBe(false)
  })

  it('no le cree a los kilómetros de relleno ni a los imposibles para su edad', () => {
    expect(motoValuationTrustedKm({ km: 25_000, year: 2019 }, NOW)).toBe(25_000)
    expect(motoValuationTrustedKm({ km: 12_345, year: 2019 }, NOW)).toBeNull()
    expect(motoValuationTrustedKm({ km: 500, year: 2015 }, NOW)).toBeNull()
    // Una moto de este año con 500 km es creíble: la guarda de km por año empieza a los tres.
    expect(motoValuationTrustedKm({ km: 500, year: 2026 }, NOW)).toBe(500)
    expect(motoValuationTrustedKm({ km: 400_000, year: 2010 }, NOW)).toBeNull()
    expect(motoValuationTrustedKm({ km: null, year: 2019 }, NOW)).toBeNull()
  })
})

describe('lo que pesan un año y 10.000 km', () => {
  /** Un catálogo sin ruido: cada precio sale exacto de una caída por año y otra por km. */
  function syntheticCatalogue(annualDrop: number, perTenThousandKm: number): MotoValuationRow[] {
    const rows: MotoValuationRow[] = []
    for (let model = 0; model < 12; model++) {
      const base = 1_000 + model * 700
      for (let index = 0; index < 12; index++) {
        const year = 2014 + ((index * 5 + model) % 12)
        const km = 4_000 + ((index * 7_919 + model * 3_001) % 60_000)
        rows.push(
          row({
            modelSlug: `modelo-${model}`,
            model: `Modelo ${model}`,
            year,
            km,
            priceUsd:
              base * (1 - annualDrop) ** (NOW - year) * (1 - perTenThousandKm) ** (km / 10_000),
          })
        )
      }
    }
    return rows
  }

  it('recupera los dos coeficientes a la vez, medidos dentro de cada modelo', () => {
    const coefficients = motoValuationCoefficients(syntheticCatalogue(0.05, 0.03), NOW)
    expect(coefficients.measured).toBe(true)
    expect(coefficients.annualDrop).toBeCloseTo(0.05, 4)
    expect(coefficients.perTenThousandKm).toBeCloseTo(0.03, 4)
  })

  it('usa el respaldo fechado si el catálogo no alcanza para medir', () => {
    const coefficients = motoValuationCoefficients([row(), row(), row()], NOW)
    expect(coefficients).toEqual({ ...MOTO_VALUATION_FALLBACK, rows: 0, measured: false })
  })

  it('nunca devuelve un coeficiente negativo ni absurdo', () => {
    // Un catálogo donde lo más viejo pide MÁS (clásicas): la caída se acota a cero, no se invierte.
    const coefficients = motoValuationCoefficients(syntheticCatalogue(-0.2, 0.5), NOW)
    expect(coefficients.annualDrop).toBe(0)
    expect(coefficients.perTenThousandKm).toBeLessThanOrEqual(0.12)
  })

  it('con ese catálogo exacto, tasar cada aviso con los demás casi no se equivoca', () => {
    const rows = syntheticCatalogue(0.05, 0.03)
    const accuracy = motoValuationAccuracy(rows, motoValuationCoefficients(rows, NOW), NOW)
    expect(accuracy.modelo.covered).toBe(rows.length)
    expect(accuracy.modelo.medianError).toBeLessThan(0.02)
  })
})

describe('la escalera: modelo, después marca y cilindrada, después nada', () => {
  it('tasa con el mismo modelo y la ventana de años más angosta que junte cinco', () => {
    const rows = [
      ...[1_400, 1_500, 1_600, 1_700, 1_800].map(priceUsd => row({ year: 2020, priceUsd })),
      row({ year: 2012, priceUsd: 600 }),
    ]
    const { estimate, miss } = estimateMotoValue(rows, request(), FLAT, { nowYear: NOW })
    expect(miss).toBeNull()
    expect(estimate).toMatchObject({ basis: 'modelo', yearWindow: 1, n: 5, mid: 1_600 })
    expect(estimate!.low).toBe(1_500)
    expect(estimate!.high).toBe(1_700)
  })

  it('ensancha la ventana cuando el año pedido no junta cinco', () => {
    const rows = [2014, 2016, 2018, 2022, 2024].map(year => row({ year }))
    expect(
      estimateMotoValue(rows, request(), FLAT, { nowYear: NOW }).estimate?.yearWindow
    ).toBeNull()
    const near = [2018, 2019, 2021, 2022, 2022].map(year => row({ year }))
    expect(estimateMotoValue(near, request(), FLAT, { nowYear: NOW }).estimate?.yearWindow).toBe(2)
  })

  it('baja al escalón de marca y cilindrada cuando el modelo no alcanza, y lo dice', () => {
    const rows = [
      row(), // el único YBR
      ...[1_900, 2_000, 2_100, 2_200, 2_300].map(priceUsd =>
        row({ modelSlug: 'fz', model: 'FZ', displacement: 130, priceUsd })
      ),
      // Otra marca con la misma cilindrada no entra: una 125 de una marca no cuesta lo que otra.
      row({ brandSlug: 'yumbo', brand: 'Yumbo', modelSlug: 'gs', priceUsd: 700 }),
      // Y una Yamaha de 250 cc tampoco.
      row({ modelSlug: 'fz25', model: 'FZ25', displacement: 250, priceUsd: 4_000 }),
    ]
    const result = estimateMotoValue(rows, request(), FLAT, { nowYear: NOW })
    expect(result.modelListings).toBe(1)
    // La cilindrada sale de los avisos del modelo pedido.
    expect(result.displacement).toBe(125)
    expect(result.estimate).toMatchObject({ basis: 'marca-cilindrada', displacement: 125, n: 6 })
    expect(result.estimate!.comparables.every(item => item.row.brandSlug === 'yamaha')).toBe(true)
    expect(result.estimate!.max).toBeLessThan(4_000)
  })

  it('sin modelo se tasa por la cilindrada que escribió la persona', () => {
    const rows = [1, 2, 3, 4, 5].map(() => row({ modelSlug: 'fz', displacement: 150 }))
    const result = estimateMotoValue(rows, request({ modelSlug: null, displacement: 150 }), FLAT, {
      nowYear: NOW,
    })
    expect(result.estimate?.basis).toBe('marca-cilindrada')
    expect(result.modelListings).toBe(0)
  })

  it('dice por qué no hay número: falta la cilindrada o faltan avisos', () => {
    const noSize = [row({ displacement: null }), row({ displacement: null })]
    expect(estimateMotoValue(noSize, request(), FLAT, { nowYear: NOW })).toMatchObject({
      estimate: null,
      miss: 'sin-cilindrada',
    })
    expect(estimateMotoValue([row(), row()], request(), FLAT, { nowYear: NOW })).toMatchObject({
      estimate: null,
      miss: 'pocos-avisos',
    })
  })

  it('no mezcla eléctricas con nafta ni avisos con riesgo declarado', () => {
    const rows = [
      ...[1, 2, 3, 4].map(() => row()),
      row({ fuel: 'electrica' }),
      row({ risks: [{ category: 'papeles' }] }),
    ]
    expect(estimateMotoValue(rows, request(), FLAT, { nowYear: NOW }).estimate).toBeNull()
    expect(estimateMotoValue([...rows, row()], request(), FLAT, { nowYear: NOW }).estimate?.n).toBe(
      5
    )
  })

  it('`excludeKey` saca al propio aviso: es lo que usa la medición', () => {
    const rows = [1, 2, 3, 4, 5].map(() => row())
    expect(
      estimateMotoValue(rows, request(), FLAT, { nowYear: NOW, excludeKey: rows[0]!.key }).estimate
    ).toBeNull()
  })
})

describe('llevar cada comparable al año y los km pedidos', () => {
  const coefficients: MotoValuationCoefficients = {
    annualDrop: 0.1,
    perTenThousandKm: 0.05,
    rows: 500,
    measured: true,
  }

  it('un comparable más nuevo se baja y uno más viejo se sube', () => {
    const rows = [2021, 2021, 2021, 2021, 2021].map(year => row({ year, priceUsd: 2_000 }))
    const newer = estimateMotoValue(rows, request({ km: null }), coefficients, { nowYear: NOW })
    expect(newer.estimate!.mid).toBe(1_800)
    const older = rows.map(item => ({ ...item, year: 2019 }))
    expect(
      estimateMotoValue(older, request({ km: null }), coefficients, { nowYear: NOW }).estimate!.mid
    ).toBe(2_222)
  })

  it('más kilómetros que el comparable restan, con el tope de 25 %', () => {
    const rows = [1, 2, 3, 4, 5].map(() => row({ km: 10_000, priceUsd: 2_000 }))
    const more = estimateMotoValue(rows, request({ km: 20_000 }), coefficients, { nowYear: NOW })
    expect(more.estimate).toMatchObject({ mid: 1_900, kmAdjusted: true })
    const far = estimateMotoValue(rows, request({ km: 250_000 }), coefficients, { nowYear: NOW })
    expect(far.estimate!.mid).toBe(2_000 * (1 - MOTO_VALUATION_MAX_KM_ADJUSTMENT))
  })

  it('unos km de relleno no corrigen nada, y el resultado lo dice', () => {
    const rows = [1, 2, 3, 4, 5].map(() => row({ km: 10_000, priceUsd: 2_000 }))
    const estimate = estimateMotoValue(rows, request({ km: 12_345 }), coefficients, {
      nowYear: NOW,
    }).estimate!
    expect(estimate.kmAdjusted).toBe(false)
    expect(estimate.mid).toBe(2_000)
  })

  it('ordena los comparables por cercanía: año, después kilómetros', () => {
    const rows = [
      row({ year: 2018, km: 20_000 }),
      row({ year: 2020, km: 60_000 }),
      row({ year: 2020, km: 21_000 }),
      row({ year: 2021, km: 20_000 }),
      row({ year: 2019, km: 20_000 }),
    ]
    const estimate = estimateMotoValue(rows, request(), FLAT, { nowYear: NOW }).estimate!
    expect(estimate.comparables.map(item => `${item.row.year}/${item.row.km}`)).toEqual([
      '2020/21000',
      '2020/60000',
      '2021/20000',
      '2019/20000',
      '2018/20000',
    ])
  })
})

describe('los comparables de años cercanos pesan más', () => {
  const flat = (values: number[]) => values.map(value => ({ value, weight: 1 }))

  it('con pesos iguales es el cuantil de siempre', () => {
    const values = [1_000, 1_200, 1_500, 1_900, 2_600]
    expect(motoWeightedQuantile(flat(values), 0.5)).toBe(1_500)
    expect(motoWeightedQuantile(flat(values), 0.25)).toBe(1_200)
    expect(motoWeightedQuantile(flat(values), 0.75)).toBe(1_900)
    expect(motoWeightedQuantile(flat([1_000, 2_000]), 0.5)).toBe(1_500)
    expect(motoWeightedQuantile(flat(values), 0)).toBe(1_000)
    expect(motoWeightedQuantile(flat(values), 1)).toBe(2_600)
  })

  it('un valor con más peso tira del cuantil hacia sí', () => {
    const heavyLow = [
      { value: 1_000, weight: 4 },
      { value: 2_000, weight: 1 },
      { value: 3_000, weight: 1 },
    ]
    expect(motoWeightedQuantile(heavyLow, 0.5)).toBeLessThan(2_000)
    expect(motoWeightedQuantile(heavyLow, 0.5)).toBeGreaterThanOrEqual(1_000)
    // Nunca sale del rango de los valores, ni con un solo dato ni sin ninguno.
    expect(motoWeightedQuantile([{ value: 1_800, weight: 0.2 }], 0.5)).toBe(1_800)
    expect(motoWeightedQuantile([], 0.5)).toBe(0)
    expect(motoWeightedQuantile([{ value: 900, weight: 0 }], 0.5)).toBe(0)
  })

  it('el peso cae con los años de diferencia, igual hacia adelante que hacia atrás', () => {
    expect(motoValuationYearWeight(2014, 2014)).toBe(1)
    expect(motoValuationYearWeight(2015, 2014)).toBe(0.5)
    expect(motoValuationYearWeight(2013, 2014)).toBe(0.5)
    expect(motoValuationYearWeight(2026, 2014)).toBeCloseTo(1 / 13)
  })

  it('dos avisos del año pedido no quedan tapados por seis de otra generación', () => {
    // El caso medido: una Yamaha FZ 2014 con dos avisos de su año y seis de 2018 a 2026.
    const model = { model: 'FZ', modelSlug: 'fz', marketSlug: 'yamaha-fz', displacement: 150 }
    const rows = [
      row({ ...model, year: 2014, priceUsd: 1_750, km: 50_000 }),
      row({ ...model, year: 2014, priceUsd: 2_100, km: 24_000 }),
      row({ ...model, year: 2018, priceUsd: 2_300, km: 7_500 }),
      row({ ...model, year: 2020, priceUsd: 3_300, km: 37_200 }),
      row({ ...model, year: 2024, priceUsd: 4_790, km: null }),
      row({ ...model, year: 2024, priceUsd: 3_885, km: 8_000 }),
      row({ ...model, year: 2024, priceUsd: 3_800, km: 8_000 }),
      row({ ...model, year: 2026, priceUsd: 4_300, km: 227 }),
    ]
    const { estimate } = estimateMotoValue(
      rows,
      request({ modelSlug: 'fz', year: 2014, km: null }),
      FLAT,
      { nowYear: NOW }
    )
    expect(estimate).toMatchObject({ basis: 'modelo', yearWindow: null, n: 8 })
    // Sin pesos la mediana de los ocho es 3.550; con pesos queda del lado de los dos de 2014.
    expect(estimate!.mid).toBeLessThan(2_400)
    expect(estimate!.mid).toBeGreaterThanOrEqual(1_750)
    // El mínimo y el máximo siguen siendo los del grupo: los pesos no esconden avisos.
    expect(estimate).toMatchObject({ min: 1_750, max: 4_790 })
  })
})

describe('el veredicto mira el rango, no la mediana', () => {
  const estimate = {
    low: 1_400,
    mid: 1_500,
    high: 1_700,
    comparables: [1_300, 1_400, 1_500, 1_700, 1_900].map(adjustedUsd => ({
      row: row(),
      adjustedUsd,
    })),
  }

  it('dentro de la mitad central es «justo», aunque no sea la mediana', () => {
    expect(motoValuationPosition(1_400, estimate).verdict).toBe('justo')
    expect(motoValuationPosition(1_700, estimate).verdict).toBe('justo')
    const upper = motoValuationPosition(1_650, estimate)
    expect(upper.verdict).toBe('justo')
    expect(upper.gap).toBeCloseTo(0.1, 10)
  })

  it('«muy» recién a más de 15 % del borde del rango', () => {
    expect(motoValuationPosition(1_390, estimate).verdict).toBe('bajo')
    expect(motoValuationPosition(1_190, estimate).verdict).toBe('bajo')
    expect(motoValuationPosition(1_180, estimate).verdict).toBe('muy-bajo')
    expect(motoValuationPosition(1_710, estimate).verdict).toBe('alto')
    expect(motoValuationPosition(1_950, estimate).verdict).toBe('alto')
    expect(motoValuationPosition(1_960, estimate).verdict).toBe('muy-alto')
  })

  it('cuenta qué parte de los comparables pide menos', () => {
    expect(motoValuationPosition(1_200, estimate).cheaperShare).toBe(0)
    expect(motoValuationPosition(1_600, estimate).cheaperShare).toBe(0.6)
  })
})

describe('las opciones del formulario', () => {
  it('agrupa por marca y modelo, con la cilindrada mediana y las eléctricas aparte', () => {
    const options = motoValuationOptions([
      row({ displacement: 124 }),
      row({ displacement: 125 }),
      row({ displacement: 150 }),
      row({ fuel: 'electrica', displacement: null }),
      row({ brandSlug: 'honda', brand: 'Honda', modelSlug: 'cg-150', model: 'CG 150' }),
      row({ flags: ['damaged'] }),
    ])
    expect(options.map(brand => [brand.slug, brand.listings])).toEqual([
      ['yamaha', 4],
      ['honda', 1],
    ])
    expect(options[0]!.models).toEqual([
      expect.objectContaining({ slug: 'ybr-125', listings: 3, displacement: 125, electric: false }),
      expect.objectContaining({ slug: 'ybr-125', listings: 1, displacement: null, electric: true }),
    ])
  })
})

describe('lo que llega por la URL', () => {
  it('acota cada campo y descarta lo que no puede ser', () => {
    expect(
      normalizeMotoAppraisalQuery(
        {
          marca: 'Yamaha<script>',
          modelo: 'ybr-125',
          cc: '125',
          anio: '2019',
          km: '25.000',
          precio: '1500',
          electrica: '1',
        },
        NOW
      )
    ).toEqual({
      brand: 'yamahascript',
      model: 'ybr-125',
      electric: true,
      displacement: 125,
      year: 2019,
      km: 25_000,
      priceUsd: 1_500,
    })
    const bad = normalizeMotoAppraisalQuery(
      { marca: ['a'], cc: '9000', anio: '1950', km: '900000', precio: '50' },
      NOW
    )
    expect(bad).toMatchObject({
      brand: '',
      displacement: null,
      year: null,
      km: null,
      priceUsd: null,
    })
  })

  it('la URL lleva sólo lo que la persona completó', () => {
    const query = normalizeMotoAppraisalQuery({ marca: 'honda', anio: '2020', cc: '150' }, NOW)
    expect(motoAppraisalQueryParams(query)).toEqual({ marca: 'honda', cc: '150', anio: '2020' })
  })
})

describe('las preguntas y el contrato con el servidor', () => {
  it('las preguntas tienen ids únicos y no prometen una tasación', () => {
    expect(new Set(MOTO_VALUATION_FAQ.map(item => item.id)).size).toBe(MOTO_VALUATION_FAQ.length)
    expect(MOTO_VALUATION_FAQ[0]!.answer).toMatch(/precios pedidos, no de ventas cerradas/)
  })

  // Una proyección explícita sin el campo de una guarda la deja muerta con los tests en verde: si
  // las filas llegan sin `risks` o sin `currencyInferred`, todo aviso es «limpio».
  it('el servidor lee de la base los campos de los que dependen las guardas', () => {
    const source = readFileSync(
      join(__dirname, '..', '..', 'server', 'utils', 'motoValuation.ts'),
      'utf8'
    )
    const projection = source.slice(
      source.indexOf('const PROJECTION'),
      source.indexOf('} as const')
    )
    for (const field of [
      'flags',
      'risks',
      'currencyInferred',
      'priceUsd',
      'displacement',
      'fuel',
      'km',
    ])
      expect(projection, field).toMatch(new RegExp(`\\b${field}: 1`))
  })
})
