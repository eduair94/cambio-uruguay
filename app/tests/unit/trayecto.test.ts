// El trayecto en el mapa del asesor de bicicletas y monopatines: la regla de las subidas contra
// rutas reales, los topes del control y el nombre de los lugares.
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import {
  parseTrayectoPunto,
  trayectoEsEsquina,
  trayectoKmDia,
  trayectoLugares,
  trayectoLugaresDeGoogle,
  trayectoPuntoParam,
  trayectoSubidas,
  type TrayectoCoord,
} from '../../utils/trayecto'

/** Cinco respuestas de brouter.de del 21/12/2026 (coordenadas, largo, subida y desnivel). */
const rutas = JSON.parse(
  readFileSync(join(__dirname, '..', 'fixtures', 'trayectos-brouter.json'), 'utf8')
) as Record<string, { metros: number; subida: number; desnivel: number; coords: TrayectoCoord[] }>
const subidas = (name: string) => {
  const r = rutas[name]!
  return trayectoSubidas(r.coords, r.metros, r.subida, r.desnivel)
}

describe('subidas de trayectos conocidos', () => {
  it.each([
    ['carrascoMalvin', 'llano'],
    ['colonLaPaz', 'llano'],
    ['pocitosCiudadVieja', 'algunas'],
    ['parqueRodoTresCruces', 'algunas'],
    ['cerro', 'muchas'],
  ])('%s → %s', (name, terreno) => {
    expect(subidas(name)?.terreno).toBe(terreno)
  })

  it('lo que se baja a la ida se sube a la vuelta: el sentido no cambia el veredicto', () => {
    const { coords, metros, subida, desnivel } = rutas.cerro!
    const vuelta = trayectoSubidas([...coords].reverse(), metros, subida - desnivel, -desnivel)
    expect(subidas('cerro')).toEqual({ terreno: 'muchas', idaM: 101, vueltaM: 0 })
    expect(vuelta).toEqual({ terreno: 'muchas', idaM: 0, vueltaM: 101 })
  })
})

describe('subidas sin altura', () => {
  it('no estima cuando la ruta no trae la altura', () => {
    const plano: TrayectoCoord[] = [
      [-56.16, -34.9],
      [-56.17, -34.9],
    ]
    expect(trayectoSubidas(plano, 900, 0, 0)).toBeNull()
    expect(trayectoSubidas([], 900, 0, 0)).toBeNull()
  })

  it('un punto suelto sin altura no la rompe (BRouter los deja sobre el agua)', () => {
    const coords = rutas.carrascoMalvin!.coords
    expect(coords.some(c => c.length < 3)).toBe(true)
    expect(subidas('carrascoMalvin')).toEqual({ terreno: 'llano', idaM: 2, vueltaM: 3 })
  })

  it('una respuesta sin la subida total no se publica como cero', () => {
    const r = rutas.cerro!
    expect(trayectoSubidas(r.coords, r.metros, Number.NaN, 0)).toBeNull()
  })
})

describe('kilómetros por día', () => {
  const limits = { min: 2, max: 60 }
  it('cuenta ida y vuelta, o sólo la ida', () => {
    expect(trayectoKmDia(7.2, true, limits)).toEqual({ kmDia: 14, tope: false })
    expect(trayectoKmDia(7.2, false, limits)).toEqual({ kmDia: 7, tope: false })
  })
  it('se queda dentro del control y avisa si la ruta lo supera', () => {
    expect(trayectoKmDia(0.4, true, limits)).toEqual({ kmDia: 2, tope: false })
    expect(trayectoKmDia(30, true, limits)).toEqual({ kmDia: 60, tope: false })
    expect(trayectoKmDia(31, true, limits)).toEqual({ kmDia: 60, tope: true })
  })
})

describe('puntos', () => {
  it('van y vuelven por la URL', () => {
    const point = { lat: -34.9058, lng: -56.1894 }
    expect(parseTrayectoPunto(trayectoPuntoParam(point))).toEqual(point)
  })
  it.each([undefined, '', '-34.9', '-34.9,-56.1,3', 'a,b', '-34.6,-58.9', ['-34.9,-56.1']])(
    'rechaza %j',
    value => expect(parseTrayectoPunto(value)).toBeNull()
  )
})

describe('lugares de Photon', () => {
  const feature = (properties: Record<string, unknown>, coordinates = [-56.1894, -34.9058]) => ({
    properties: { countrycode: 'UY', osm_type: 'N', osm_id: 1, ...properties },
    geometry: { coordinates },
  })
  it('arma el nombre sin repetir y deja uno por texto', () => {
    const shopping = {
      name: 'Shopping Tres Cruces',
      street: 'Bulevar General Artigas',
      housenumber: '1825',
      district: 'Tres Cruces',
      city: 'Montevideo',
    }
    const items = trayectoLugares({
      features: [
        feature(shopping),
        feature({ ...shopping, osm_id: 2 }),
        feature({ name: 'Montevideo', city: 'Montevideo', osm_id: 3 }),
      ],
    })
    expect(items.map(item => item.label)).toEqual([
      'Shopping Tres Cruces, Bulevar General Artigas 1825, Tres Cruces, Montevideo',
      'Montevideo',
    ])
  })
  it('descarta lo que no es de Uruguay y lo que no tiene forma', () => {
    expect(
      trayectoLugares({
        features: [
          feature({ name: 'UBA', countrycode: 'AR' }),
          feature({ name: 'Lejos' }, [-60, -34.6]),
          feature({}),
          null,
        ],
      })
    ).toEqual([])
    expect(trayectoLugares(null)).toEqual([])
  })
})

describe('las esquinas', () => {
  it('reconoce un cruce y no una dirección ni un lugar', () => {
    for (const text of ['18 de Julio y Ejido', 'rivera esq. soca', 'Rivera esquina Soca', 'A & B'])
      expect(trayectoEsEsquina(text), text).toBe(true)
    for (const text of ['Ejido 1234', 'Yaguarón 1300', 'Tres Cruces', '18 de julio y'])
      expect(trayectoEsEsquina(text), text).toBe(false)
  })
  it('pone el cruce antes que el comercio de la esquina, sin repetir nombres', () => {
    const at = (label: string, lat: number) => ({ label, lat, lng: -56.156 })
    const found = trayectoLugaresDeGoogle([
      at('Bar (Rivera y Soca)', -34.90306),
      at('Rivera & Soca, Montevideo', -34.90313),
      at('Rivera & Soca, Montevideo', -34.90316),
    ])
    expect(found.map(item => item.label)).toEqual([
      'Rivera & Soca, Montevideo',
      'Bar (Rivera y Soca)',
    ])
    expect(found[0]).toMatchObject({ id: 'g-34.90313,-56.15600', lat: -34.90313 })
  })
})
