import { describe, expect, it } from 'vitest'
import {
  SOLAR_EQ_PER_PAGE,
  type SolarEquipment,
  type SolarMetaDoc,
  solarEquipmentChips,
  solarEquipmentFilterCount,
  solarEquipmentFresh,
  solarEquipmentList,
  solarEquipmentNormalize,
  solarEquipmentParams,
  solarEquipmentPrice,
  solarEquipmentPriceAnswer,
  solarEquipmentPriceRows,
  solarEquipmentSpecs,
  solarEquipmentUnit,
  solarEquipmentWithout,
} from '../../utils/solarEquipment'
import { solarUnits } from '../../utils/solarFormat'

const row = (over: Partial<SolarEquipment> = {}): SolarEquipment => ({
  listingId: 'ml:1',
  kind: 'panel',
  variantLabel: 'Panel de más de 500 W',
  condition: 'new',
  source: 'mercadolibre',
  sellerKey: 'ml:9',
  sellerName: 'Vendedor',
  brand: 'Trina Solar',
  brandKey: 'trina solar',
  title: 'Panel Solar Trina 550w Monocristalino',
  url: 'https://articulo.mercadolibre.com.uy/MLU-1',
  image: null,
  price: 170,
  currency: 'USD',
  priceUsd: 170,
  listPrice: null,
  discountPct: null,
  unitUsd: 0.31,
  department: null,
  freeShipping: null,
  firstSeen: '2026-12-21',
  system: null,
  watts: 550,
  kw: null,
  kwh: null,
  volts: null,
  chemistry: null,
  kwhMonth: null,
  ...over,
})
const inverter = (over: Partial<SolarEquipment> = {}) =>
  row({
    listingId: 'st:1',
    kind: 'inversor',
    source: 'store',
    sellerKey: 'nexolar',
    sellerName: 'Nexolar',
    brand: 'Growatt',
    brandKey: 'growatt',
    title: 'Inversor Híbrido Growatt 5kw',
    price: 900,
    priceUsd: 900,
    unitUsd: 180,
    watts: null,
    kw: 5,
    system: 'hibrido',
    ...over,
  })
const kit = (over: Partial<SolarEquipment> = {}) =>
  row({
    listingId: 'ml:2',
    kind: 'kit',
    title: 'Kit Solar Off Grid 3kw',
    brand: '',
    brandKey: '',
    price: 60_000,
    currency: 'UYU',
    priceUsd: 1_500,
    unitUsd: null,
    watts: null,
    kw: 3,
    system: 'offgrid',
    ...over,
  })
const META: SolarMetaDoc = {
  key: 'paneles-solares-equipos',
  generatedAt: '2026-12-21T23:40:00.000Z',
  usdUyu: 40,
  listings: 3,
  runs: [{ key: 'nexolar', ok: true, listings: 1, note: 'interna' }],
  summary: [
    {
      kind: 'panel',
      variant: 'mas-500',
      label: 'Panel de más de 500 W',
      medianUsd: 180,
      p25Usd: 160,
      p75Usd: 220,
      n: 12,
      unitUsd: 0.32,
    },
  ],
  freshDays: 3,
}
const ROWS = [row(), inverter(), kit()]
const list = (input: Record<string, unknown> = {}, rows = ROWS) =>
  solarEquipmentList(rows, META, solarEquipmentNormalize(input))
const ids = (input: Record<string, unknown>) => list(input).items.map(item => item.listingId)

describe('la consulta', () => {
  it('va y vuelve por la dirección, y lo inventado se descarta', () => {
    const params = { tipo: 'panel,kit', vende: 'nexolar', precioMaxUsd: '500', orden: 'unidad' }
    expect(solarEquipmentParams(solarEquipmentNormalize(params))).toEqual(params)
    expect(solarEquipmentParams(solarEquipmentNormalize({ tipo: 'x', orden: 'z' }))).toEqual({})
  })

  it('el orden y la página no cuentan como filtros', () => {
    const query = solarEquipmentNormalize({ tipo: 'panel', orden: 'recientes', pagina: '3' })
    expect(solarEquipmentFilterCount(query)).toBe(1)
    expect(solarEquipmentWithout(query, ['tipo'])).toMatchObject({ tipo: '', pagina: 1 })
  })
})

describe('los filtros', () => {
  it('dentro de un filtro alcanza con una opción; entre filtros se cumplen todos', () => {
    expect(ids({ tipo: 'panel,kit' })).toEqual(['ml:1', 'ml:2'])
    expect(ids({ tipo: 'panel,kit', sistema: 'offgrid' })).toEqual(['ml:2'])
  })

  it('Mercado Libre es un solo vendedor y cada tienda el suyo', () => {
    expect(ids({ vende: 'mercadolibre' })).toEqual(['ml:1', 'ml:2'])
    expect(ids({ vende: 'nexolar' })).toEqual(['st:1'])
  })

  it('el precio se compara en dólares aunque el aviso esté en pesos', () => {
    expect(ids({ precioMinUsd: '1000' })).toEqual(['ml:2'])
  })

  it('busca sin acentos y con todas las palabras', () => {
    expect(ids({ q: 'hibrido GROWATT' })).toEqual(['st:1'])
    expect(ids({ q: 'growatt panel' })).toEqual([])
  })

  it('cada opción cuenta sin su propio filtro, con los demás puestos', () => {
    const { facets } = list({ tipo: 'panel', vende: 'mercadolibre' })
    expect(facets.tipo.map(facet => facet.title)).toEqual([
      'Kits sin instalación (1)',
      'Paneles solares (1)',
    ])
    expect(facets.vende).toEqual([
      { value: 'mercadolibre', label: 'Mercado Libre', title: 'Mercado Libre (1)' },
    ])
  })
})

describe('orden y páginas', () => {
  it('por unidad deja afuera lo que no la tiene y no mezcla W con kW', () => {
    expect(ids({ orden: 'unidad' })).toEqual(['ml:1', 'st:1'])
  })

  it('pagina sin repetir ni saltear con precios iguales', () => {
    const many = Array.from({ length: SOLAR_EQ_PER_PAGE + 5 }, (_, at) =>
      row({ listingId: `ml:${String(at).padStart(3, '0')}` })
    )
    const seen = [list({}, many), list({ pagina: '2' }, many)].flatMap(page =>
      page.items.map(item => item.listingId)
    )
    expect(new Set(seen).size).toBe(many.length)
  })
})

describe('lo que se muestra', () => {
  it('cada aviso en su moneda, con los dólares al lado si está en pesos', () => {
    expect(solarEquipmentPrice(row())).toEqual({ main: 'US$\u00A0170', usd: null })
    expect(solarEquipmentPrice(kit())).toEqual({
      main: '$\u00A060.000',
      usd: 'unos US$\u00A01.500',
    })
  })

  it('el precio por unidad, sólo donde compara', () => {
    expect(solarEquipmentUnit(row())).toBe('US$\u00A00,31 por W')
    expect(solarEquipmentUnit(inverter())).toBe('US$\u00A0180 por kW')
    expect(solarEquipmentUnit(kit())).toBeNull()
  })

  it('las características salen del aviso y nada se inventa', () => {
    expect(solarEquipmentSpecs(inverter())).toEqual(['5 kW', 'Híbrido'])
    expect(solarEquipmentSpecs(kit({ kwhMonth: 465 }))).toContain('465 kWh/mes según el aviso')
    expect(solarEquipmentSpecs(row({ watts: null }))).toEqual([])
  })

  it('los chips dicen lo elegido con sus nombres', () => {
    const query = solarEquipmentNormalize({
      tipo: 'bateria',
      marca: 'growatt',
      precioMinUsd: '100',
    })
    expect(solarEquipmentChips(query, list().facets).map(chip => chip.label)).toEqual([
      'Baterías',
      'Growatt',
      'Desde US$\u00A0100',
    ])
  })
})

describe('la corrida', () => {
  it('sin documento está preparando; con él, no viajan las notas internas', () => {
    expect(solarEquipmentList([], null, solarEquipmentNormalize({})).status).toBe('preparing')
    expect(list().coverage?.runs).toEqual([{ key: 'nexolar', ok: true, listings: 1 }])
  })

  it('sólo filas vistas en la ventana y con precio creíble', () => {
    expect(solarEquipmentFresh('2026-12-21', 3)).toEqual({
      lastSeen: { $gte: '2026-12-18' },
      suspect: false,
    })
  })

  it('la respuesta de precios usa los números de la tabla, o no da ninguno', () => {
    expect(solarEquipmentPriceRows(META)[0]).toMatchObject({
      median: 'US$\u00A0180',
      range: 'US$\u00A0160 a 220',
      unit: 'US$\u00A00,32 por W',
      n: 12,
    })
    expect(solarEquipmentPriceAnswer(META)).toContain('US$\u00A0180')
    expect(solarEquipmentPriceAnswer(META)).toContain('si es de más de 500 W')
    expect(solarEquipmentPriceAnswer(null)).not.toMatch(/\d/)
  })
})

describe('solarUnits', () => {
  it('no separa la cifra de su unidad, y no toca las palabras', () => {
    expect(solarUnits('3 kW, 10 paneles de 315 W')).toBe('3\u00A0kW, 10 paneles de 315\u00A0W')
    expect(solarUnits('370 kWh por mes, 2 Westinghouse')).toBe(
      '370\u00A0kWh por mes, 2 Westinghouse'
    )
  })
})
