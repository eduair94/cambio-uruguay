import { describe, expect, it } from 'vitest'
import {
  RECENT_SEARCH_LIMIT,
  RECENT_SEARCH_MAX_AGE_MS,
  RECENT_SEARCH_STEP_MS,
  forgetRecentSearch,
  parseRecentSearches,
  recentSearchKey,
  recentSearchWhen,
  rememberRecentSearch,
  type RecentSearch,
} from '../../utils/recentSearches'

const NOW = new Date(2026, 11, 2, 15, 0).getTime()
const entry = (params: Record<string, string>, over: Partial<RecentSearch> = {}): RecentSearch => ({
  params,
  label: Object.values(params).join(' · '),
  total: 10,
  at: NOW,
  ...over,
})

describe('búsquedas recientes', () => {
  it('la misma búsqueda da la misma clave, sin importar el orden ni la página', () => {
    expect(recentSearchKey({ fuel: 'electrico,hibrido', priceMax: '30000' })).toBe(
      recentSearchKey({ priceMax: '30000', page: '3', fuel: 'electrico,hibrido' })
    )
  })

  it('la última pasa adelante, sin repetirse, y no guarda la página', () => {
    let list: RecentSearch[] = []
    list = rememberRecentSearch(list, entry({ fuel: 'diesel' }), NOW)
    list = rememberRecentSearch(list, entry({ brand: 'toyota' }), NOW)
    list = rememberRecentSearch(list, entry({ fuel: 'diesel', page: '4' }, { total: 12 }), NOW)
    expect(list.map(item => item.params)).toEqual([{ fuel: 'diesel' }, { brand: 'toyota' }])
    expect(list[0]!.total).toBe(12)
  })

  it('cambiar el orden o la cantidad por página no es otra búsqueda', () => {
    let list = rememberRecentSearch([], entry({ types: 'apartamento,casa' }), NOW)
    list = rememberRecentSearch(
      list,
      entry({ types: 'apartamento,casa', sort: 'precio', perPage: '48' }, { label: 'x' }),
      NOW
    )
    expect(list).toHaveLength(1)
    expect(list[0]!.params.sort).toBe('precio')
  })

  it('dos filas con el mismo texto no conviven', () => {
    const list = rememberRecentSearch([], entry({ department: 'Rocha' }, { label: 'Rocha' }), NOW)
    const next = entry({ department: 'Rocha', radio: '5' }, { label: 'Rocha', at: NOW + 1 })
    expect(rememberRecentSearch(list, next, NOW + 1)).toEqual([next])
  })

  it('armar una búsqueda de a un filtro deja una sola fila', () => {
    const steps: Array<Record<string, string>> = [
      { type: 'apartamento' },
      { types: 'apartamento,casa' },
      { types: 'apartamento,casa', residencias: 'ocultar' },
      { types: 'apartamento,casa', residencias: 'ocultar', priceMax: '20000' },
      { types: 'apartamento,casa', residencias: 'ocultar', priceMax: '25000' },
    ]
    let list: RecentSearch[] = [entry({ department: 'Rocha' }, { at: NOW - 60_000 })]
    steps.forEach((params, n) => {
      const at = NOW + n * 60_000
      list = rememberRecentSearch(list, entry(params, { at }), at)
    })
    expect(list.map(item => item.params)).toEqual([steps[4], { department: 'Rocha' }])
  })

  it('la misma búsqueda con más filtros, pasada la media hora, es otra', () => {
    const old = entry({ brand: 'toyota' }, { at: NOW - RECENT_SEARCH_STEP_MS - 1 })
    const next = entry({ brand: 'toyota', fuel: 'diesel' })
    expect(rememberRecentSearch([old], next, NOW)).toEqual([next, old])
  })

  it('cambiar la marca o el modelo es otra búsqueda', () => {
    let list = rememberRecentSearch([], entry({ brand: 'peugeot', model: '208' }), NOW)
    list = rememberRecentSearch(list, entry({ brand: 'peugeot', model: '2008' }), NOW)
    list = rememberRecentSearch(list, entry({ brand: 'fiat' }), NOW)
    expect(list).toHaveLength(3)
  })

  it('al sacar filtros de a uno quedan la más precisa y la más amplia', () => {
    const steps: Array<Record<string, string>> = [
      { brand: 'toyota', fuel: 'diesel', color: 'rojo' },
      { brand: 'toyota', fuel: 'diesel' },
      { brand: 'toyota' },
    ]
    let list: RecentSearch[] = []
    for (const params of steps) list = rememberRecentSearch(list, entry(params), NOW)
    expect(list.map(item => item.params)).toEqual([steps[2], steps[0]])
  })

  it('una sin resultados se reemplaza por la que la aflojó', () => {
    let list = rememberRecentSearch([], entry({ brand: 'byd', fuel: 'diesel' }, { total: 0 }), NOW)
    list = rememberRecentSearch(list, entry({ brand: 'byd' }), NOW)
    expect(list.map(item => item.params)).toEqual([{ brand: 'byd' }])
  })

  it('lo ya guardado con repetidas se limpia al leerlo', () => {
    const raw = JSON.stringify([
      entry({ types: 'casa', priceMax: '20000' }),
      entry({ types: 'casa', priceMax: '20000', sort: 'precio' }),
      entry({ type: 'casa' }),
    ])
    expect(parseRecentSearches(raw, NOW)).toHaveLength(1)
  })

  it('guarda a lo sumo cinco y olvida las de más de dos meses', () => {
    let list: RecentSearch[] = [entry({ q: 'vieja' }, { at: NOW - RECENT_SEARCH_MAX_AGE_MS - 1 })]
    for (let n = 0; n < 8; n++) list = rememberRecentSearch(list, entry({ q: `b${n}` }), NOW)
    expect(list).toHaveLength(RECENT_SEARCH_LIMIT)
    expect(list.some(item => item.params.q === 'vieja')).toBe(false)
    expect(list[0]!.params.q).toBe('b7')
  })

  it('una búsqueda sin filtros o sin etiqueta no se guarda', () => {
    expect(rememberRecentSearch([], entry({}), NOW)).toEqual([])
    expect(rememberRecentSearch([], entry({ q: 'x' }, { label: '  ' }), NOW)).toEqual([])
  })

  it('lo leído del almacenamiento pasa sólo si es válido', () => {
    expect(parseRecentSearches(null, NOW)).toEqual([])
    expect(parseRecentSearches('{roto', NOW)).toEqual([])
    expect(parseRecentSearches('{"no":"lista"}', NOW)).toEqual([])
    const raw = JSON.stringify([
      entry({ fuel: 'diesel' }),
      { params: { fuel: 'diesel' }, label: 'repetida', at: NOW },
      { params: 'nada', label: 'x', at: NOW },
      { params: { q: 'x' }, label: '', at: NOW },
      { params: { q: 'y' }, label: 'sin total', at: NOW, total: 'mucho' },
      { params: { q: 'z', n: 3 }, label: 'valor que no es texto', at: NOW },
    ])
    expect(parseRecentSearches(raw, NOW)).toEqual([
      entry({ fuel: 'diesel' }),
      { params: { q: 'y' }, label: 'sin total', at: NOW, total: null },
      { params: { q: 'z' }, label: 'valor que no es texto', at: NOW, total: null },
    ])
  })

  it('se puede sacar una', () => {
    const list = [entry({ q: 'a' }), entry({ q: 'b' })]
    expect(forgetRecentSearch(list, { q: 'a' }).map(item => item.params.q)).toEqual(['b'])
  })

  it('dice cuándo con lo justo para reconocerla', () => {
    expect(recentSearchWhen(NOW - 20_000, NOW)).toBe('Recién')
    expect(recentSearchWhen(NOW - 20 * 60_000, NOW)).toBe('Hace 20 min')
    expect(recentSearchWhen(NOW - 3 * 3_600_000, NOW)).toBe('Hoy')
    expect(recentSearchWhen(NOW - 24 * 3_600_000, NOW)).toBe('Ayer')
    expect(recentSearchWhen(new Date(2026, 10, 30, 10).getTime(), NOW)).toBe('Lun')
    expect(recentSearchWhen(new Date(2026, 10, 12, 10).getTime(), NOW)).toBe('12/11')
  })
})
