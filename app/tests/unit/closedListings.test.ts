import { describe, expect, it } from 'vitest'
import {
  closedDay,
  closedEstadoOptions,
  closedFactsLine,
  closedFilterChips,
  closedFiltered,
  closedListMatch,
  closedNormalizeQuery,
  closedPriceLine,
  closedQueryParams,
  closedQueryWithout,
  closedRubroOptions,
  closedSinceLabel,
  closedStateLabel,
  closedTotal,
  type ClosedCounts,
} from '../../utils/closedListings'

const query = (raw: Record<string, unknown> = {}) => closedNormalizeQuery(raw)
const COUNTS: ClosedCounts = {
  computadoras: { sold: 5, removed: 2 },
  autos: { sold: 1, unlisted: 10 },
}

describe('la dirección de /avisos-vendidos-uruguay', () => {
  it('acepta varios valores por filtro y descarta lo que no existe', () => {
    const read = query({ rubro: 'autos,nada,computadoras', estado: 'vendido', orden: 'x' })
    expect(closedQueryParams(read)).toEqual({ rubro: 'computadoras,autos', estado: 'vendido' })
  })
  it('sin filtros queda limpia, y sólo así se indexa', () => {
    expect(closedFiltered(query())).toBe(false)
    expect(closedFiltered(query({ pagina: '2' }))).toBe(true)
  })
  it('quitar un filtro vuelve a la primera página', () => {
    const read = query({ rubro: 'autos', q: 'gol', pagina: '3' })
    expect(closedQueryParams(closedQueryWithout(read, ['rubro']))).toEqual({ q: 'gol' })
  })
})

describe('qué se busca', () => {
  it('«Ya no está publicado» junta lo que retiró Facebook y lo que dejó su portal', () => {
    expect(closedListMatch(query({ estado: 'retirado' }))).toEqual({
      state: { $in: ['removed', 'unlisted'] },
    })
  })
  it('el texto se busca sin acentos ni signos', () => {
    expect(closedListMatch(query({ q: 'Pocitos, (2)' }))).toEqual({
      $and: [{ words: { $regex: '\\bpocitos' } }, { words: { $regex: '\\b2' } }],
    })
  })
})

describe('los conteos', () => {
  it('el total sale de la tabla con los dos filtros puestos', () => {
    expect(closedTotal(COUNTS, query())).toBe(18)
    expect(closedTotal(COUNTS, query({ rubro: 'autos', estado: 'retirado' }))).toBe(10)
  })
  it('cada opción cuenta con el otro filtro puesto', () => {
    const read = query({ rubro: 'autos', estado: 'vendido' })
    expect(closedRubroOptions(COUNTS, read)[0]!.title).toBe('Computadoras (5)')
    expect(closedEstadoOptions(COUNTS, read).at(-1)!.title).toBe('Ya no está publicado (10)')
  })
  it('cada filtro puesto es una etiqueta que se quita sola', () => {
    const chips = closedFilterChips(query({ q: 'gol', rubro: 'autos,motos', estado: 'vendido' }))
    expect(chips.map(chip => chip.label)).toEqual([
      '«gol»',
      'Autos usados o Motos usadas',
      'Vendido o alquilado',
    ])
  })
})

describe('lo que dice la tarjeta', () => {
  it('sólo dice vendido si lo dijo el aviso', () => {
    expect(closedStateLabel({ state: 'sold', rubro: 'autos' })).toBe('Vendido')
    expect(closedStateLabel({ state: 'sold', rubro: 'alquileres' })).toBe('Alquilado')
    for (const state of ['removed', 'unlisted'] as const)
      expect(closedStateLabel({ state, rubro: 'autos' })).toBe('Ya no está publicado')
  })
  it('una fecha sin hora es ese día en Uruguay', () => {
    expect(closedDay('2026-12-20')).toBe('20 de diciembre')
    expect(closedDay('2026-12-25T01:00:00.000Z')).toBe('24 de diciembre')
    expect(closedDay('')).toBe('')
  })
  it('la fecha sale en el idioma del lector y va aparte de la frase que la presenta', () => {
    expect(closedDay('2026-12-20', 'en')).toBe('December 20')
    expect(closedDay('2026-12-20', 'fr')).toBe('20 décembre')
    expect(closedSinceLabel({ state: 'unlisted' })).toBe('Publicado por última vez:')
    expect(closedSinceLabel({ state: 'sold' })).toBe('Cambio detectado:')
  })
  it('escribe precio y datos como los demás directorios', () => {
    expect(closedPriceLine({ price: 55_000, currency: 'UYU' })).toBe('$ 55.000')
    expect(closedPriceLine({ price: 1_250, currency: 'USD' })).toBe('US$ 1.250')
    expect(closedPriceLine({ price: null, currency: null })).toBe('')
    expect(
      closedFactsLine({ facts: { propertyType: 'apartamento', bedrooms: 1, area: 45.2 } })
    ).toBe('Apartamento · 1 dormitorio · 45 m²')
  })
})
