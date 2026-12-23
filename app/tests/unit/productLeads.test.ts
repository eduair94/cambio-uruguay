import { describe, expect, it } from 'vitest'
import { DESK_VERTICALS } from '../../../classes/advertcontacts/directories'
import {
  productLeadCategoriesPipeline,
  productLeadPipeline,
  productLeadQueryFrom,
  readProductLeadCategories,
} from '../../server/utils/productLeadQuery'
import { exportPhone } from '../../server/utils/leadExport'
import { summaryFilters, summaryPipeline } from '../../server/utils/leadSummary'
import { LEAD_FILTER_KEYS, PRODUCT_LEAD_VERTICALS, leadDeskLink } from '../../utils/propertyLeads'
import { pageMeta } from '../../utils/pageSeo'
import { PRODUCT_LEADS_PAGE } from '../../utils/productLeadsPage'

const matchOf = (raw: Record<string, unknown>, only?: string[]) =>
  (
    productLeadPipeline(productLeadQueryFrom(raw), 0, 25, only)[0] as {
      $match: Record<string, any>
    }
  ).$match

describe('mesa de contactos de productos', () => {
  it('muestra los mismos directorios que consulta el backend, sin autos ni alquileres', () => {
    expect([...PRODUCT_LEAD_VERTICALS]).toEqual([...DESK_VERTICALS])
    expect(PRODUCT_LEAD_VERTICALS).not.toContain('autos')
    expect(PRODUCT_LEAD_VERTICALS).not.toContain('alquileres')
  })

  it('sin filtros trae sólo contactos con número: un aviso pendiente no es un contacto', () => {
    expect(matchOf({})).toEqual({
      vertical: { $in: [...PRODUCT_LEAD_VERTICALS] },
      phone: { $type: 'string' },
    })
    expect(JSON.stringify(productLeadCategoriesPipeline()[0])).toContain('"phone"')
  })

  it('acepta varias opciones por filtro y descarta las que no existen', () => {
    const match = matchOf({
      category: 'moto,computadora',
      condition: 'used,roto',
      department: 'Canelones,Montevideo,Narnia',
      source: 'facebook',
      currency: 'USD',
      priceMin: '100',
      priceMax: '',
    })
    expect(match['listing.category']).toEqual({ $in: ['computadora', 'moto'] })
    expect(match['listing.condition']).toBe('used')
    expect(match['listing.department']).toEqual({ $in: ['Montevideo', 'Canelones'] })
    expect(match.source).toBe('facebook')
    expect(match['listing.currency']).toBe('USD')
    expect(match['listing.price']).toEqual({ $gte: 100 })
  })

  it('no deja pasar un operador ni una expresión regular del visitante', () => {
    const query = productLeadQueryFrom({
      q: 'moto (125)',
      category: { $ne: null },
      sort: '$where',
      currency: { $gt: '' },
      priceMin: { $gt: 0 },
    })
    expect(query).toMatchObject({
      category: '',
      sort: 'observedAt',
      currency: null,
      priceMin: null,
    })
    const match = matchOf({ q: 'moto (125)' })
    expect(String(match.$or[0]['listing.title'])).toBe('/moto \\(125\\)/i')
  })

  it('el aviso diario usa la misma tubería, restringida a sus avisos', () => {
    expect(matchOf({ category: 'moto' }, ['fb:1']).advertId).toEqual({ $in: ['fb:1'] })
  })

  it('el orden desempata por fecha y por aviso, así una página no repite filas', () => {
    const facet = productLeadPipeline(productLeadQueryFrom({ sort: 'price' }), 0, 25).at(-1) as any
    expect(facet.$facet.rows[0]).toEqual({ $sort: { price: -1, observedAt: -1, id: 1 } })
  })

  it('el resumen de los directorios sale de la misma tubería, sin filas', () => {
    expect(summaryFilters('productos', { category: 'moto', q: 'x' })).toEqual({ category: 'moto' })
    const table = productLeadPipeline(productLeadQueryFrom({ category: 'moto' }), null, null)
    expect(JSON.stringify(summaryPipeline(table))).not.toContain('"rows"')
  })

  it('arma las opciones de rubro con su conteo', () => {
    expect(
      readProductLeadCategories([
        { _id: 'moto', label: 'Moto', count: 61 },
        { _id: null, count: 4 },
      ])
    ).toEqual([{ value: 'moto', label: 'Moto', count: 61 }])
  })

  it('la descarga censura el número y lo dice', () => {
    expect(exportPhone('+59899123456', false)).toEqual({ phone: '+598 99 *** 456', masked: 'si' })
    expect(exportPhone('+59899123456', true)).toEqual({ phone: '+59899123456', masked: 'no' })
  })

  it('cada filtro de la URL lo entiende la consulta', () => {
    const query = productLeadQueryFrom({})
    for (const key of LEAD_FILTER_KEYS.productos)
      expect(query).toHaveProperty(key === 'wa' ? 'whatsapp' : key)
    expect(leadDeskLink('productos', { category: 'moto', brand: 'Yumbo' })).toBe(
      '/contactos-productos-uruguay?category=moto'
    )
  })

  it('la página entra en el resultado de Google', () => {
    const meta = pageMeta(PRODUCT_LEADS_PAGE)
    expect(meta.description.length).toBeLessThanOrEqual(155)
    expect(meta.title.length).toBeLessThanOrEqual(65)
  })
})
