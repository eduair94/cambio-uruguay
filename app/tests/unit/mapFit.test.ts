// El encuadre de un mapa que sabe dónde se busca.
//
// Medido en producción el 5/12/2026, con el mapa de alquileres a pantalla completa: 2.387 avisos de
// «Montevideo», tres con la coordenada en Salto, Durazno y Treinta y Tres (el pin mal puesto en el
// portal de origen). Encuadrar sobre todos mostraba el país entero y un solo grupo de 2.384 sobre la
// capital: el visitante que filtró por Montevideo veía Uruguay. Los puntos de afuera se siguen
// dibujando; lo que no hacen es decidir la cámara.
import { describe, expect, it } from 'vitest'
import { boundsWithin, expandGeoBox, inGeoBox, type GeoBox } from '../../utils/mapFit'
import { RENTAL_DEPARTMENTS } from '../../utils/rentals'
import {
  DEPARTMENT_BOXES,
  URUGUAY_BOX,
  URUGUAY_FIT_MARGIN,
  uruguayFitBox,
} from '../../utils/uruguayBounds'

/** La plaza principal de cada capital departamental (OpenStreetMap). */
const CAPITALS: Record<string, [lat: number, lng: number]> = {
  Artigas: [-30.4, -56.47],
  Canelones: [-34.52, -56.28],
  'Cerro Largo': [-32.37, -54.17],
  Colonia: [-34.47, -57.84],
  Durazno: [-33.38, -56.52],
  Flores: [-33.52, -56.9],
  Florida: [-34.1, -56.21],
  Lavalleja: [-34.37, -55.24],
  Maldonado: [-34.91, -54.96],
  Montevideo: [-34.906, -56.2],
  Paysandú: [-32.32, -58.08],
  'Río Negro': [-33.13, -58.3],
  Rivera: [-30.9, -55.55],
  Rocha: [-34.48, -54.33],
  Salto: [-31.39, -57.96],
  'San José': [-34.34, -56.71],
  Soriano: [-33.25, -58.03],
  Tacuarembó: [-31.71, -55.98],
  'Treinta y Tres': [-33.23, -54.38],
}

describe('las cajas de los departamentos', () => {
  it('hay una por cada departamento del directorio, con el mismo nombre', () => {
    expect(Object.keys(DEPARTMENT_BOXES).sort()).toEqual([...RENTAL_DEPARTMENTS].sort())
  })

  it('cada una es una caja de verdad, dentro de Uruguay', () => {
    for (const [name, [south, west, north, east]] of Object.entries(DEPARTMENT_BOXES)) {
      expect(south, name).toBeLessThan(north)
      expect(west, name).toBeLessThan(east)
      expect(south, name).toBeGreaterThan(-35.1)
      expect(north, name).toBeLessThan(-30)
      expect(west, name).toBeGreaterThan(-58.6)
      expect(east, name).toBeLessThan(-53.1)
    }
  })

  it('la capital de cada departamento cae en la suya', () => {
    for (const name of RENTAL_DEPARTMENTS) {
      const [lat, lng] = CAPITALS[name]!
      expect(inGeoBox(lat, lng, DEPARTMENT_BOXES[name]!), name).toBe(true)
    }
  })

  it('la caja de Montevideo deja afuera a Salto, Durazno y Treinta y Tres', () => {
    const montevideo = uruguayFitBox('Montevideo')
    for (const name of ['Salto', 'Durazno', 'Treinta y Tres']) {
      const [lat, lng] = CAPITALS[name]!
      expect(inGeoBox(lat, lng, montevideo), name).toBe(false)
    }
  })

  it('el país es la unión de las diecinueve', () => {
    for (const box of Object.values(DEPARTMENT_BOXES)) {
      expect(URUGUAY_BOX[0]).toBeLessThanOrEqual(box[0])
      expect(URUGUAY_BOX[1]).toBeLessThanOrEqual(box[1])
      expect(URUGUAY_BOX[2]).toBeGreaterThanOrEqual(box[2])
      expect(URUGUAY_BOX[3]).toBeGreaterThanOrEqual(box[3])
    }
    // Tierra firme: la caja de OSM del país baja hasta -35,78 por las aguas del Río de la Plata.
    expect(URUGUAY_BOX[0]).toBeGreaterThan(-35.1)
  })
})

describe('uruguayFitBox', () => {
  it('sin departamento, o con un nombre que no conoce, mira el país', () => {
    const country = expandGeoBox(URUGUAY_BOX, URUGUAY_FIT_MARGIN)
    expect(uruguayFitBox()).toEqual(country)
    expect(uruguayFitBox('')).toEqual(country)
    expect(uruguayFitBox(null)).toEqual(country)
    expect(uruguayFitBox('Buenos Aires')).toEqual(country)
    // Lo que llega es un parámetro de la URL: un nombre heredado de Object no es un departamento.
    expect(uruguayFitBox('constructor')).toEqual(country)
  })

  it('con departamento, su caja con un poco de aire', () => {
    const [south, west, north, east] = DEPARTMENT_BOXES.Montevideo!
    expect(uruguayFitBox('Montevideo')).toEqual([
      south - URUGUAY_FIT_MARGIN,
      west - URUGUAY_FIT_MARGIN,
      north + URUGUAY_FIT_MARGIN,
      east + URUGUAY_FIT_MARGIN,
    ])
  })
})

describe('boundsWithin', () => {
  const box: GeoBox = [-35, -57, -34, -56]

  it('el caso medido: tres pines perdidos no agrandan el encuadre', () => {
    const points = [
      { lat: -34.9058, lng: -56.1913 }, // Cordón
      { lat: -34.9087, lng: -56.1507 }, // Pocitos
      { lat: -34.8581, lng: -56.2247 }, // Prado
      { lat: -31.3895, lng: -57.9612 }, // Salto
      { lat: -33.3794, lng: -56.5227 }, // Durazno
      { lat: -33.2325, lng: -54.3831 }, // Treinta y Tres
    ]
    expect(boundsWithin(points, uruguayFitBox('Montevideo'))).toEqual([
      -34.9087, -56.2247, -34.8581, -56.1507,
    ])
    // Sin departamento todos son del país y todos encuadran.
    expect(boundsWithin(points, uruguayFitBox())).toEqual([-34.9087, -57.9612, -31.3895, -54.3831])
  })

  it('ninguno adentro: null, para que el mapa encuadre lo que tenga', () => {
    expect(boundsWithin([{ lat: -31.39, lng: -57.96 }], box)).toBeNull()
    expect(boundsWithin([], box)).toBeNull()
  })

  it('los bordes cuentan y una coordenada que no es un número no', () => {
    expect(boundsWithin([{ lat: -35, lng: -57 }], box)).toEqual([-35, -57, -35, -57])
    expect(
      boundsWithin(
        [
          { lat: Number.NaN, lng: -56.5 },
          { lat: -34.5, lng: Number.POSITIVE_INFINITY },
        ],
        box
      )
    ).toBeNull()
  })

  it('un solo punto adentro da una caja de un punto', () => {
    expect(boundsWithin([{ lat: -34.5, lng: -56.5 }], box)).toEqual([-34.5, -56.5, -34.5, -56.5])
  })
})
