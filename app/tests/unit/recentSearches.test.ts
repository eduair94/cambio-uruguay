import { describe, expect, it } from 'vitest'
import {
  RECENT_SEARCH_LIMIT,
  RECENT_SEARCH_MAX_AGE_MS,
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

  it('guarda a lo sumo seis y olvida las de más de dos meses', () => {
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
