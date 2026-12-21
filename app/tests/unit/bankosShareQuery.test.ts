import { describe, expect, it } from 'vitest'
import { BANKOS_CARDS } from '../../utils/bankos'
import {
  bankosBankIdsFromParam,
  bankosExtrasFromQuery,
  bankosExtrasToQuery,
  bankosFiltersFromQuery,
  bankosFiltersToQuery,
  resolveCategoryParam,
} from '../../utils/bankosShareQuery'
import { normalizeSharePath } from '../../utils/sharedLinks'

describe('bankos share query: filtros', () => {
  it('ida y vuelta de una búsqueda con todos los filtros', () => {
    const filters = {
      search: 'farmacia pocitos',
      category: 'Farmacias',
      onlyToday: true,
      onlyTopRated: true,
      sort: 'discount' as const,
      tier: 'itau.credito.1abc2d',
    }
    const query = bankosFiltersToQuery(filters)
    expect(query).toEqual({
      q: 'farmacia pocitos',
      categoria: 'Farmacias',
      hoy: '1',
      nota: '4.5',
      orden: 'descuento',
      tramo: 'itau.credito.1abc2d',
    })
    expect(bankosFiltersFromQuery(query)).toEqual(filters)
  })

  it('lo de siempre no se escribe y la cercanía no viaja', () => {
    const base = { search: '  ', category: '', onlyToday: false, onlyTopRated: false }
    expect(bankosFiltersToQuery({ ...base, sort: 'rating' })).toEqual({})
    expect(bankosFiltersToQuery({ ...base, sort: 'distance' })).toEqual({})
  })

  it('valores raros se ignoran o se limpian', () => {
    const f = bankosFiltersFromQuery({
      q: ['<script>x</script>', 'otro'],
      orden: 'cercania',
      hoy: 'si',
      nota: '5',
    })
    expect(f.search).toBe('scriptx/script')
    expect(f.sort).toBe('rating')
    expect(f.onlyToday).toBe(false)
    expect(f.onlyTopRated).toBe(false)
    expect(f.tier).toBe('')
  })

  it('un tramo de un emisor que no existe o mal escrito no filtra', () => {
    expect(bankosFiltersFromQuery({ tramo: 'zzz.credito.abc' }).tier).toBe('')
    expect(bankosFiltersFromQuery({ tramo: 'itau.prepaga.abc' }).tier).toBe('')
    expect(bankosFiltersFromQuery({ tramo: 'itau.credito.abc!' }).tier).toBe('')
    expect(bankosFiltersFromQuery({ tramo: 'ITAU.Debito.k9' }).tier).toBe('itau.debito.k9')
  })
})

describe('bankos share query: tarjetas y zona', () => {
  it('las tarjetas viajan ordenadas y «todas» cuando son todas', () => {
    expect(bankosExtrasToQuery({ cards: ['itau_debit', 'brou_credit'], zone: null })).toEqual({
      tarjetas: 'brou_credit,itau_debit',
    })
    const all = BANKOS_CARDS.map(c => c.id)
    expect(bankosExtrasToQuery({ cards: all, zone: null })).toEqual({ tarjetas: 'todas' })
    expect(bankosExtrasFromQuery({ tarjetas: 'todas' }).cards).toEqual(all)
  })

  it('una tarjeta que no existe no entra; sin ninguna válida no hay tarjetas', () => {
    expect(bankosExtrasFromQuery({ tarjetas: 'itau_debit,zzz' }).cards).toEqual(['itau_debit'])
    expect(bankosExtrasFromQuery({ tarjetas: 'zzz' }).cards).toBeNull()
  })

  it('la zona se redondea hacia afuera a dos decimales (un barrio, no una casa)', () => {
    const { zona } = bankosExtrasToQuery({
      cards: null,
      zone: [-34.91234, -56.16789, -34.90111, -56.15022],
    })
    expect(zona).toBe('-34.92,-56.17,-34.90,-56.15')
    expect(bankosExtrasFromQuery({ zona }).zone).toEqual([-34.92, -56.17, -34.9, -56.15])
  })

  it('una zona fuera de Uruguay o mal formada se ignora', () => {
    expect(bankosExtrasFromQuery({ zona: '40.7,-74.0,40.8,-73.9' }).zone).toBeNull()
    expect(bankosExtrasFromQuery({ zona: '-34.9,-56.1,-34.95,-56.0' }).zone).toBeNull()
    expect(bankosExtrasFromQuery({ zona: 'a,b,c,d' }).zone).toBeNull()
  })

  it('el enlace corto conserva la búsqueda de la página', () => {
    expect(
      normalizeSharePath(
        '/descuentos-con-tarjeta-uruguay?q=grido&hoy=1&tarjetas=itau_debit&zona=-34.92,-56.17,-34.90,-56.15&x=1'
      )
    ).toBe(
      '/descuentos-con-tarjeta-uruguay?hoy=1&q=grido&tarjetas=itau_debit&zona=-34.92%2C-56.17%2C-34.90%2C-56.15'
    )
  })
})

describe('the `banco` entry link', () => {
  it('reads one bank, several, names with accents and spacing', () => {
    expect(bankosBankIdsFromParam('itau')).toEqual(['itau'])
    expect(bankosBankIdsFromParam('itau,oca')).toEqual(['itau', 'oca'])
    expect(bankosBankIdsFromParam('Itaú, OCA ,itau')).toEqual(['itau', 'oca'])
    expect(bankosBankIdsFromParam('club el país')).toEqual(['clubelpais'])
    expect(bankosBankIdsFromParam('Mercado-Pago')).toEqual(['mercadopago'])
    expect(bankosBankIdsFromParam(['brou', 'itau'])).toEqual(['brou'])
  })

  it('ignores what is not a bank of the map', () => {
    expect(bankosBankIdsFromParam('noexiste')).toEqual([])
    expect(bankosBankIdsFromParam('')).toEqual([])
    expect(bankosBankIdsFromParam(undefined)).toEqual([])
    expect(bankosBankIdsFromParam('itau,<script>')).toEqual(['itau'])
  })
})

describe('resolveCategoryParam: el rubro de un enlace contra los rubros cargados', () => {
  const rubros = ['Cafeterías', 'Farmacias', 'Restaurantes']

  it('el mismo rubro sin mayúsculas ni tildes', () => {
    expect(resolveCategoryParam('farmacias', rubros)).toEqual({ category: 'Farmacias' })
    expect(resolveCategoryParam('cafeterias', rubros)).toEqual({ category: 'Cafeterías' })
  })

  it('un rubro que no existe pasa a ser la búsqueda, no un filtro mudo', () => {
    expect(resolveCategoryParam('zapateria', rubros)).toEqual({ search: 'zapateria' })
  })
})
