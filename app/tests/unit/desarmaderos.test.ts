import { describe, expect, it } from 'vitest'
import {
  DESARMADEROS_DEFAULT_STATE,
  type DesarmaderoEntry,
  type DesarmaderosState,
  desarmaderoCatalogPath,
  desarmaderoMapsUrl,
  desarmaderoPlace,
  desarmaderosDay,
  desarmaderosFacets,
  desarmaderosQueryFromState,
  desarmaderosResults,
  desarmaderosStateFromQuery,
} from '../../utils/desarmaderos'

const entry = (over: Partial<DesarmaderoEntry>): DesarmaderoEntry => ({
  placeId: 'ChIJ-prueba-0001',
  name: 'Desarmadero de prueba',
  kind: 'desarmadero',
  department: 'Montevideo',
  locality: 'Montevideo',
  barrio: null,
  address: null,
  rating: null,
  firstSeen: '2026-12-22',
  lastSeen: '2026-12-22',
  ...over,
})
const entries = [
  entry({
    placeId: 'a',
    name: 'Desarmadero Warnes',
    barrio: 'Peñarol, Lavalleja',
    rating: { value: 4.5, count: 305 },
  }),
  entry({ placeId: 'b', name: 'Desarmadero Atalivar', rating: { value: 5, count: 1 } }),
  entry({
    placeId: 'c',
    name: 'Autopartes Olivera',
    kind: 'autopartes',
    department: 'Canelones',
    locality: 'Barros Blancos',
    rating: { value: 4.2, count: 17 },
  }),
  entry({ placeId: 'd', name: 'Desarmadero El Nano', department: 'Maldonado', locality: null }),
]
const state = (over: Partial<DesarmaderosState>): DesarmaderosState => ({
  ...DESARMADEROS_DEFAULT_STATE,
  ...over,
})
const ids = (over: Partial<DesarmaderosState> = {}) =>
  desarmaderosResults(entries, state(over)).map(item => item.placeId)

describe('directorio de desarmaderos', () => {
  it('ordena por cantidad de reseñas, no por puntaje, y por nombre si se pide', () => {
    expect(ids()).toEqual(['a', 'c', 'b', 'd'])
    expect(ids({ orden: 'nombre' })).toEqual(['c', 'b', 'd', 'a'])
  })

  it('suma opciones dentro de un filtro y exige todos los filtros', () => {
    expect(ids({ departamento: 'canelones,maldonado' })).toEqual(['c', 'd'])
    expect(ids({ departamento: 'canelones,maldonado', tipo: 'desarmadero' })).toEqual(['d'])
  })

  it('busca sin acentos en nombre, barrio, localidad y departamento', () => {
    expect(ids({ q: 'penarol' })).toEqual(['a'])
    expect(ids({ q: 'olivera barros' })).toEqual(['c'])
    expect(ids({ q: 'nadaquever' })).toEqual([])
  })

  it('la URL ida y vuelta conserva el estado, y lo inválido se ignora', () => {
    const full = state({
      q: 'warnes',
      departamento: 'canelones,montevideo',
      tipo: 'autopartes',
      orden: 'nombre',
    })
    expect(desarmaderosStateFromQuery(desarmaderosQueryFromState(full))).toEqual(full)
    expect(desarmaderosQueryFromState(state({}))).toEqual({})
    expect(desarmaderosStateFromQuery({ departamento: 'narnia', tipo: 'x', orden: 'y' })).toEqual(
      DESARMADEROS_DEFAULT_STATE
    )
  })

  it('cuenta cada opción sobre todo el directorio', () => {
    const facets = desarmaderosFacets(entries)
    expect(facets.departamento).toHaveLength(19)
    expect(facets.departamento.find(item => item.value === 'montevideo')?.title).toBe(
      'Montevideo (2)'
    )
    expect(facets.tipo.map(item => item.title)).toEqual(['Desarmadero (3)', 'Autopartes (1)'])
  })

  it('dice el lugar sin repetirlo ni confundir un barrio con un departamento', () => {
    expect(entries.map(desarmaderoPlace)).toEqual([
      'Peñarol / Lavalleja, Montevideo',
      'Montevideo',
      'Barros Blancos, Canelones',
      'Maldonado',
    ])
  })

  it('arma el enlace a la ficha por place id y la fecha en día uruguayo', () => {
    expect(desarmaderoMapsUrl({ placeId: 'ChIJ_x-1', name: 'El Ñandú & Hnos' })).toBe(
      'https://www.google.com/maps/search/?api=1&query=El+%C3%91and%C3%BA+%26+Hnos&query_place_id=ChIJ_x-1'
    )
    expect(desarmaderosDay('2026-12-22')).toBe('22 de diciembre de 2026')
  })

  it('sólo enlaza el catálogo de quien lo publica', () => {
    expect(desarmaderoCatalogPath({ name: 'Autopartes Gil' })).toBe(
      '/repuestos-de-autos-uruguay?vendedor=gil'
    )
    expect(desarmaderoCatalogPath({ name: 'Autopartes Mendoza' })).toBeNull()
  })
})
