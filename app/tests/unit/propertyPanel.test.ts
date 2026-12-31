import { describe, expect, it } from 'vitest'
import {
  isPanelNode,
  isPanelRowId,
  panelAdvertIds,
  panelAdvertOf,
  panelPlanOf,
  panelQueryOf,
  panelScopeOf,
  panelWeeks,
  panelWeeksRange,
  priceStateOf,
} from '../../utils/propertyPanel'

describe('the advert somebody pasted', () => {
  it.each([
    ['https://www.infocasas.com.uy/casa-santa-monica/190013771?utm=x', 'infocasas:190013771'],
    [
      'https://apartamento.mercadolibre.com.uy/MLU-1530817192-apartamento-de-1-dormitorio-_JM#polycard',
      'mercadolibre:MLU1530817192',
    ],
    [
      'casasweb.com/ALQUILER__ARTIGAS_INMOBILIARIA_APARTAMENTO_AGUADA_MONTEVIDEO_CW148365',
      'casasweb:CW148365',
    ],
    [
      'https://inmuebles.elpais.com.uy/property/6b1ae528ee2d11008eeae636',
      'elpais:6b1ae528ee2d11008eeae636',
    ],
    ['https://m.facebook.com/marketplace/item/1605212424599596/', 'facebook:1605212424599596'],
    ['https://www.tiktok.com/@kd_/video/7717686190161497362', 'tiktok:7717686190161497362'],
    ['https://www.instagram.com/p/DhVmB2vmyro/', 'instagram:DhVmB2vmyro'],
  ])('%s', (link, listingId) => {
    expect(panelAdvertOf(link)).toEqual({ listingId })
  })

  it('reads our own pages, in any language', () => {
    expect(
      panelAdvertOf('https://cambio-uruguay.com/en/alquileres/montevideo-prado-17i37qb')
    ).toEqual({ page: 'montevideo-prado-17i37qb', operation: 'rent' })
    expect(
      panelAdvertOf('https://www.cambio-uruguay.com/venta-viviendas-uruguay/infocasas-123?x=1')
    ).toEqual({ page: 'infocasas-123', operation: 'sale' })
  })

  it('reads the report an agency sends to the owner', () => {
    const id = 'rent:casasweb:CW223270'
    const report = 'https://cambio-uruguay.com/panel-inmobiliario/informe/'
    expect(panelAdvertOf(report + id)).toEqual({ id })
    expect(panelAdvertOf(report + encodeURIComponent(id))).toEqual({ id })
    expect(panelAdvertOf(`${report}rent:$ne:1`)).toBeNull()
  })

  it('finds a sale of Casasweb, whose stored reference has no letters', () => {
    expect(panelAdvertIds('casasweb:CW234567')).toEqual([
      'rent:casasweb:CW234567',
      'sale:casasweb:234567',
    ])
    expect(panelAdvertIds('elpais:66aa')).toEqual(['rent:elpais:66aa', 'sale:elpais:66aa'])
  })

  it('says no to anything else', () => {
    for (const text of [
      '',
      null,
      'Meikle',
      'nicolas de modena',
      'https://infocasas.com.uy.evil.test/x/190013771',
      'https://www.infocasas.com.uy/inmobiliarias/perfil/117272-prop',
      'https://cambio-uruguay.com/dolar-hoy',
      'javascript:alert(1)',
      `https://www.infocasas.com.uy/${'a'.repeat(700)}/190013771`,
    ])
      expect(panelAdvertOf(text), String(text)).toBeNull()
  })
})

describe('what reaches the database', () => {
  it('accepts ids and names of agencies, never an operator', () => {
    expect(isPanelRowId('rent:mercadolibre:MLU1530817192')).toBe(true)
    expect(isPanelRowId('rent:x')).toBe(false)
    expect(isPanelRowId({ $ne: null })).toBe(false)
    expect(isPanelNode('elpais:couste-pose')).toBe(true)
    expect(isPanelNode('$where:1')).toBe(false)
  })

  it('a barrio needs its department', () => {
    expect(panelScopeOf({ operation: 'rent', neighborhood: 'Centro' })).toEqual({
      operation: 'rent',
      department: null,
      neighborhood: null,
    })
    expect(panelScopeOf({ operation: { $ne: 1 }, department: ' Montevideo ' })).toEqual({
      operation: null,
      department: 'Montevideo',
      neighborhood: null,
    })
  })

  it('keeps the known filters, and a barrio with a comma in one piece', () => {
    const zone = 'rent|montevideo|parque batlle, villa dolores|apartamento'
    expect(
      panelQueryOf({
        operation: 'sale,rent,x',
        state: 'late,above',
        zone: `${zone};bad;${zone}`,
        agency: 'infocasas:91,$x',
        sort: 'price',
        page: '3',
      })
    ).toEqual({
      operation: 'rent,sale',
      state: 'above,late',
      zone,
      agency: 'infocasas:91',
      sort: 'price',
      page: 3,
    })
    expect(panelQueryOf({ page: '-1', sort: 'x' })).toMatchObject({ page: 1, sort: 'gap' })
  })
})

describe('what the figures say', () => {
  it('is above or below only past the usual error of the estimate', () => {
    expect([14.9, 15, -14.9, -15, 0].map(priceStateOf)).toEqual([
      'price',
      'above',
      'price',
      'below',
      'price',
    ])
  })

  it('does not call dear or cheap what cannot be compared', () => {
    expect([60, 60.1, 200, -40, -40.1].map(priceStateOf)).toEqual([
      'above',
      'unlike',
      'unlike',
      'below',
      'unlike',
    ])
  })

  it('weeks, never days and never zero', () => {
    expect([0, 3, 7, 25].map(panelWeeks)).toEqual([1, 1, 1, 4])
    expect(panelWeeksRange({ fromWeeks: 4.6, halfWeeks: 8, toWeeks: 13.2 })).toBe('5–13')
    expect(panelWeeksRange({ fromWeeks: 0.2, halfWeeks: 1, toWeeks: 1.2 })).toBe('1')
    expect(panelWeeksRange({ fromWeeks: 9, halfWeeks: 20, toWeeks: null })).toBe('9+')
    expect(panelWeeksRange({ fromWeeks: null, halfWeeks: null, toWeeks: null })).toBe('26+')
    expect(panelWeeksRange(null)).toBeNull()
  })

  it('keeps thirty agencies in the filter', () => {
    const nodes = Array.from(
      { length: 31 },
      (_, n) => `mercadolibre:inmobiliaria-con-nombre-largo-${n}`
    )
    expect(panelQueryOf({ agency: nodes.join(',') }).agency.split(',')).toEqual(nodes.slice(0, 30))
  })

  it('opens what each plan includes', () => {
    expect((['none', 'aporte', 'completo', 'empresa'] as const).map(panelPlanOf)).toEqual([
      'gratis',
      'gratis',
      'completo',
      'empresa',
    ])
  })
})
