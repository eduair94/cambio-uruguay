import { describe, expect, it } from 'vitest'
import {
  advertiserCsv,
  advertiserVcf,
  csvDocument,
  exportFormat,
  groupAdvertisers,
  vcardText,
  type AdvertiserInput,
} from '../../server/utils/leadExport'
import {
  cachedSummary,
  readSummary,
  summaryFilters,
  summaryPipeline,
} from '../../server/utils/leadSummary'
import { leadQueryFrom, leadPipeline } from '../../server/utils/propertyLeadQuery'
import { carLeadQueryFrom } from '../../server/utils/carLeadQuery'
import { LEAD_DESK_PATH, leadDeskLink } from '../../utils/propertyLeads'

const row = (over: Partial<AdvertiserInput>): AdvertiserInput => ({
  phone: '+598 99 123 456',
  name: 'Inmobiliaria Sur',
  sellerType: 'inmobiliaria',
  topic: 'alquiler',
  department: 'Montevideo',
  price: 30000,
  currency: 'UYU',
  observedAt: '2026-12-01T10:00:00.000Z',
  url: 'https://www.infocasas.com.uy/a',
  title: 'Apartamento en Pocitos',
  whatsapp: null,
  ...over,
})

describe('groupAdvertisers', () => {
  it('una fila por teléfono, del que más publica al que menos', () => {
    const result = groupAdvertisers([
      row({ phone: '+598 91 000 001', name: 'Uno' }),
      row({ phone: '+598 99 123 456', observedAt: '2026-12-02T00:00:00.000Z', url: 'u2' }),
      row({ phone: '+59899123456', topic: 'venta', department: 'Canelones', price: 90000 }),
    ])
    expect(result).toHaveLength(2)
    expect(result[0]).toMatchObject({
      adverts: 2,
      topics: ['alquiler', 'venta'],
      departments: ['Montevideo', 'Canelones'],
      url: 'u2',
      lastObservedAt: '2026-12-02T00:00:00.000Z',
    })
    expect(result[1]!.names).toEqual(['Uno'])
  })

  it('el rango de precios va en la moneda que más usa, sin mezclar pesos y dólares', () => {
    const [advertiser] = groupAdvertisers([
      row({ price: 150000, currency: 'USD' }),
      row({ price: 25000, currency: 'UYU' }),
      row({ price: 40000, currency: 'UYU' }),
    ])
    expect(advertiser).toMatchObject({ currency: 'UYU', priceMin: 25000, priceMax: 40000 })
  })

  it('toma el veredicto de WhatsApp que exista', () => {
    const [advertiser] = groupAdvertisers([row({ whatsapp: null }), row({ whatsapp: true })])
    expect(advertiser!.whatsapp).toBe(true)
  })
})

describe('advertiserCsv', () => {
  it('sin aporte censura cada número y lo marca', () => {
    const csv = advertiserCsv(groupAdvertisers([row({})]), false)
    expect(csv.startsWith('\uFEFFtelefono;censurado;whatsapp')).toBe(true)
    expect(csv).toContain('"+598 99 *** 456";"si"')
    expect(csv).not.toContain('123 456')
  })

  it('con aporte va completo', () => {
    expect(advertiserCsv(groupAdvertisers([row({})]), true)).toContain('"+598 99 123 456";"no"')
  })
})

describe('csvDocument', () => {
  it('escapa comillas y aplana saltos de línea', () => {
    expect(csvDocument(['a'], [['dice "hola"\nchau']])).toBe('\uFEFFa\r\n"dice ""hola"" chau"\r\n')
  })
})

describe('advertiserVcf', () => {
  it('una tarjeta vCard 3.0 por anunciante, con teléfono en formato internacional', () => {
    const vcf = advertiserVcf(
      groupAdvertisers([row({ name: 'Sur, Norte; y más' })]),
      'Inmobiliaria'
    )
    expect(vcf).toContain('BEGIN:VCARD\r\nVERSION:3.0')
    expect(vcf).toContain('FN:Sur\\, Norte\\; y más (Inmobiliaria)')
    expect(vcf).toContain('TEL;TYPE=CELL:+59899123456')
    expect(vcf).toContain('END:VCARD')
  })

  it('un particular sin nombre no queda vacío', () => {
    const vcf = advertiserVcf(
      groupAdvertisers([row({ name: null, sellerType: 'private' })]),
      'Autos'
    )
    expect(vcf).toContain('FN:Particular (Autos)')
  })

  it('escapa barras y saltos de línea', () => {
    expect(vcardText('a\\b\nc')).toBe('a\\\\b\\nc')
  })
})

describe('exportFormat', () => {
  it('CSV por aviso salvo que pida otra cosa conocida', () => {
    expect(exportFormat(undefined)).toBe('csv')
    expect(exportFormat('xlsx')).toBe('csv')
    expect(exportFormat('advertisers')).toBe('advertisers')
    expect(exportFormat('vcf')).toBe('vcf')
  })
})

describe('leadDeskLink', () => {
  it('lleva sólo las claves que la mesa entiende, en orden fijo', () => {
    expect(
      leadDeskLink('viviendas', { department: 'Montevideo', operation: 'rent', foo: 'x', q: ' ' })
    ).toBe('/contactos-inmobiliarios-uruguay?operation=rent&department=Montevideo')
    expect(leadDeskLink('autos', { brand: 'toyota', operation: 'rent' })).toBe(
      '/contactos-autos-uruguay?brand=toyota'
    )
  })

  it('sin filtros es la página pelada', () => {
    expect(leadDeskLink('autos')).toBe(LEAD_DESK_PATH.autos)
  })
})

describe('resumen de las mesas', () => {
  it('sólo acepta las claves de contexto de cada vertical', () => {
    expect(
      summaryFilters('viviendas', { department: ' Rocha ', phone: '099', operation: 'sale' })
    ).toEqual({ department: 'Rocha', operation: 'sale' })
    expect(summaryFilters('autos', { brand: 'fiat', operation: 'sale' })).toEqual({ brand: 'fiat' })
  })

  it('reemplaza el $facet de la tabla por tres conteos y no devuelve filas', () => {
    const table = leadPipeline(leadQueryFrom({ department: 'Rocha' }), null, null)
    const pipeline = summaryPipeline(table, Date.parse('2026-12-09T00:00:00Z'))
    const facet = pipeline.at(-1) as { $facet: Record<string, unknown[]> }
    expect(Object.keys(facet.$facet)).toEqual(['total', 'recent', 'whatsapp'])
    expect(JSON.stringify(facet)).toContain('2026-12-02T00:00:00.000Z')
    expect(JSON.stringify(pipeline)).not.toContain('"rows"')
  })

  it('autos usa la misma lectura de filtros que la tabla', () => {
    expect(carLeadQueryFrom({ brand: 'fiat', wa: 'yes' })).toMatchObject({
      brand: 'fiat',
      whatsapp: 'yes',
    })
  })

  it('autos filtra por la distancia a lo que pagaría una automotora', () => {
    expect(
      carLeadQueryFrom({ fit: 'negociable', negotiable: '1', sort: 'dealerGap' })
    ).toMatchObject({ fit: 'negociable', negotiable: true, sort: 'dealerGap' })
    // Un valor fuera de la lista no filtra ni ordena por nada raro.
    expect(carLeadQueryFrom({ fit: 'lejos', sort: '$where' })).toMatchObject({
      fit: null,
      negotiable: false,
      sort: 'observedAt',
    })
  })

  it('lee conteos vacíos como cero', () => {
    expect(readSummary('autos', undefined, 0)).toMatchObject({ total: 0, recent: 0, whatsapp: 0 })
  })

  it('la caché reusa el resultado y olvida un error', async () => {
    let calls = 0
    const ok = () => Promise.resolve(readSummary('viviendas', { total: [{ n: ++calls }] }))
    await cachedSummary('k1', ok, 1_000)
    expect((await cachedSummary('k1', ok, 2_000)).total).toBe(1)
    await expect(cachedSummary('k2', () => Promise.reject(new Error('x')), 1_000)).rejects.toThrow()
    expect((await cachedSummary('k2', ok, 1_001)).total).toBe(2)
  })
})
