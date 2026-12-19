import { describe, expect, it } from 'vitest'

import {
  FOREIGN_CARD_PROGRAMS,
  TOURIST_VAT,
  cleanScope,
  decreeUrl,
  foreignCardsFaqs,
  foreignCardsSources,
  foreignDaysLabel,
  foreignOfferRows,
  foreignValidityLabel,
  fullDayLabel,
  normalizeForeignCards,
  seasonalVatWindow,
} from '../../utils/foreignCards'
import { IVA_RULES } from '../../utils/ivaStatus'

const TODAY = '2026-12-19'
const WEEK = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom']

const product = (over: Record<string, unknown> = {}) => ({
  id: 'scotia-extranjera',
  banco: 'scotia',
  nombre: 'Tarjetas seleccionadas',
  paises: ['CL', 'PE', 'MX'],
  ...over,
})

const offer = (over: Record<string, unknown> = {}) => ({
  id: 'scotia:abc',
  banco: 'scotia',
  pct: 30,
  dias: WEEK,
  inicio: '2026-12-15',
  hasta: '2027-03-31',
  titular: '30% de descuento en tarjetas seleccionadas.',
  sucursal: '',
  niveles: [{ pct: 30, productos: ['scotia-extranjera'] }],
  ...over,
})

const merchant = (over: Record<string, unknown> = {}) => ({
  id: 'm1',
  nombre: 'Parador Uno',
  subrubro: 'Restaurantes',
  sucursales: [],
  ofertas: [offer()],
  ...over,
})

const normalize = (comercios: unknown[], productos: unknown[] = [product()]) =>
  normalizeForeignCards({ productos, comercios }, { today: TODAY })

describe('normalizeForeignCards', () => {
  it('never throws on an unexpected shape', () => {
    for (const raw of [null, undefined, 'x', 3, [], { comercios: 'no', productos: 7 }]) {
      expect(normalizeForeignCards(raw, { today: TODAY })).toEqual({ products: [], merchants: [] })
    }
  })

  it('publishes a merchant with its offer, days and dates as the source gives them', () => {
    const { merchants, products } = normalize([merchant()])
    expect(products).toEqual([
      {
        id: 'scotia-extranjera',
        bankId: 'scotia',
        label: 'Tarjetas seleccionadas',
        countries: ['Chile', 'Perú', 'México'],
      },
    ])
    expect(merchants).toHaveLength(1)
    expect(merchants[0]).toMatchObject({ name: 'Parador Uno', kind: 'Restaurantes', best: 30 })
    expect(merchants[0]!.offers[0]).toMatchObject({
      bankId: 'scotia',
      productIds: ['scotia-extranjera'],
      percentage: 30,
      days: [1, 2, 3, 4, 5, 6, 7],
      startsAt: '2026-12-15',
      endsAt: '2027-03-31',
      scope: null,
    })
  })

  it('drops an offer that names no known foreign product', () => {
    const unknown = offer({ niveles: [{ pct: 30, productos: ['itau-volar'] }] })
    const none = offer({ niveles: [] })
    expect(normalize([merchant({ ofertas: [unknown] })]).merchants).toEqual([])
    expect(normalize([merchant({ ofertas: [none] })]).merchants).toEqual([])
  })

  it('drops an offer without a bank or with an impossible percentage', () => {
    for (const bad of [{ banco: '' }, { pct: 0 }, { pct: 130 }, { pct: 'mucho' }]) {
      expect(normalize([merchant({ ofertas: [offer(bad)] })]).merchants).toEqual([])
    }
  })

  it('drops an expired offer and keeps the one that ends today', () => {
    const expired = offer({ id: 'old', hasta: '2026-12-18' })
    const lastDay = offer({ id: 'last', hasta: TODAY })
    const { merchants } = normalize([merchant({ ofertas: [expired, lastDay] })])
    expect(merchants[0]!.offers.map(o => o.id)).toEqual(['last'])
  })

  it('keeps unknown days and a missing end date as null, never as "always"', () => {
    const { merchants } = normalize([
      merchant({ ofertas: [offer({ dias: [], hasta: null, inicio: 'pronto' })] }),
    ])
    expect(merchants[0]!.offers[0]).toMatchObject({ days: null, endsAt: null, startsAt: null })
    expect(foreignDaysLabel(null)).toBe('No confirma qué días rige')
  })

  it('keeps only the stores the scope names when every offer has a scope', () => {
    const { merchants } = normalize([
      merchant({
        nombre: 'Cadena Grande',
        sucursales: [
          { direccion: 'Av. Gorlero 123, Punta del Este', lat: -34.96, lng: -54.95 },
          { direccion: 'Av. 18 de Julio 1000, Montevideo', lat: -34.9, lng: -56.18 },
        ],
        ofertas: [offer({ sucursal: 'del Punta del Este' })],
      }),
    ])
    expect(merchants[0]!.offers[0]!.scope).toBe('Punta del Este')
    expect(merchants[0]!.places.map(p => p.address)).toEqual(['Av. Gorlero 123, Punta del Este'])
    expect(merchants[0]!.departments).toEqual(['Maldonado'])
  })

  it('keeps every store when the offer has no scope, and repeats none', () => {
    const store = { direccion: 'Rambla 1, Punta del Este', lat: -34.96, lng: -54.95 }
    const { merchants } = normalize([merchant({ sucursales: [store, store, { direccion: '' }] })])
    expect(merchants[0]!.places).toHaveLength(1)
  })

  it('takes the department from the source list when there is no store to place', () => {
    const { merchants } = normalize([merchant({ departamentos: ['Maldonado', 'Atlántida'] })])
    expect(merchants[0]!.places).toEqual([])
    expect(merchants[0]!.departments).toEqual(['Maldonado'])
  })

  it('publishes only the products some live offer uses, and sorts merchants by name', () => {
    const unused = product({ id: 'santander-regional-visa', banco: 'santander', paises: ['AR'] })
    const { products, merchants } = normalize(
      [merchant({ id: 'b', nombre: 'Zeta' }), merchant({ id: 'a', nombre: 'Árbol' })],
      [unused, product()]
    )
    expect(products.map(p => p.id)).toEqual(['scotia-extranjera'])
    expect(merchants.map(m => m.name)).toEqual(['Árbol', 'Zeta'])
  })
})

describe('cleanScope', () => {
  it('strips only the lowercase particles the source leaves in front', () => {
    expect(cleanScope('la La Barra')).toBe('La Barra')
    expect(cleanScope('del Punta del Este')).toBe('Punta del Este')
    expect(cleanScope('La Barra')).toBe('La Barra')
    expect(cleanScope('  ')).toBeNull()
    expect(cleanScope(null)).toBeNull()
  })
})

describe('the table rows', () => {
  it('gives each offer of a merchant its own row', () => {
    const { merchants } = normalize([
      merchant({
        ofertas: [offer({ id: 'a' }), offer({ id: 'b', pct: 20, dias: ['lun', 'mar'] })],
      }),
    ])
    const rows = foreignOfferRows(merchants, TODAY)
    expect(rows.map(row => [row.percentage, row.days])).toEqual([
      [30, 'Todos los días'],
      [20, 'Lunes y martes'],
    ])
    expect(new Set(rows.map(row => row.id)).size).toBe(2)
  })

  it('words the validity without inventing an end date', () => {
    const base = normalize([merchant()]).merchants[0]!.offers[0]!
    expect(foreignValidityLabel(base, TODAY)).toBe('Hasta el 31 de marzo de 2027')
    expect(foreignValidityLabel({ ...base, endsAt: null }, TODAY)).toBe(
      'Sin fecha de fin publicada'
    )
    expect(foreignValidityLabel({ ...base, startsAt: '2027-01-10' }, TODAY)).toBe(
      'Desde el 10 de enero de 2027 hasta el 31 de marzo de 2027'
    )
    expect(foreignValidityLabel({ ...base, startsAt: '2027-01-10', endsAt: null }, TODAY)).toBe(
      'Desde el 10 de enero de 2027, sin fecha de fin publicada'
    )
  })

  it('writes dates the same on the server and in the browser', () => {
    expect(fullDayLabel('2026-11-15')).toBe('15 de noviembre de 2026')
    expect(fullDayLabel('2027-09-01')).toBe('1 de setiembre de 2027')
  })
})

describe('seasonalVatWindow', () => {
  const windows = [
    { start: '2025-11-15', end: '2026-04-30', decree: '220/025' },
    { start: '2026-11-15', end: '2027-04-30', decree: '271/026' },
  ]

  it('is active inside a window, boundaries included', () => {
    for (const day of ['2026-11-15', TODAY, '2027-04-30']) {
      expect(seasonalVatWindow(day, windows)).toEqual({
        window: windows[1],
        active: true,
        upcoming: false,
      })
    }
  })

  it('announces a decreed window that has not started', () => {
    expect(seasonalVatWindow('2026-08-01', windows)).toEqual({
      window: windows[1],
      active: false,
      upcoming: true,
    })
  })

  it('falls back to the last window, never to an invented season', () => {
    expect(seasonalVatWindow('2027-12-01', windows)).toEqual({
      window: windows[1],
      active: false,
      upcoming: false,
    })
  })

  it('reads the windows the live status uses by default', () => {
    expect(seasonalVatWindow(TODAY).window).toEqual(IVA_RULES.seasonalWindows.at(-1))
  })
})

describe('the page texts', () => {
  const window = { start: '2026-11-15', end: '2027-04-30', decree: '271/026' }

  it('dates the questions with the window it is given', () => {
    const faqs = foreignCardsFaqs(window)
    expect(new Set(faqs.map(faq => faq.id)).size).toBe(faqs.length)
    expect(faqs[0]!.answer).toContain('del 15 de noviembre de 2026 al 30 de abril de 2027')
    expect(faqs[0]!.answer).toContain('Decreto 271/026')
    for (const country of FOREIGN_CARD_PROGRAMS[0]!.countries) {
      expect(faqs[0]!.answer).toContain(country)
    }
  })

  it('states the 22/122 arithmetic it publishes', () => {
    expect(TOURIST_VAT.discountOnTotalPct).toBeCloseTo((22 / 122) * 100, 2)
  })

  it('links each decree at IMPO and skips a decree it cannot address', () => {
    expect(decreeUrl('271/026')).toBe('https://www.impo.com.uy/bases/decretos/271-2026')
    expect(decreeUrl('279/024')).toBe(TOURIST_VAT.regimeUrl)
    expect(decreeUrl('sin número')).toBeNull()
    expect(foreignCardsSources(window).map(source => source.url)).toContain(
      'https://www.impo.com.uy/bases/decretos/271-2026'
    )
    expect(foreignCardsSources({ decree: '??' })).toHaveLength(3)
  })
})
