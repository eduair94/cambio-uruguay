import { expandGeoBox, type GeoBox } from './mapFit'

/**
 * La caja (sur, oeste, norte, este) de cada departamento.
 *
 * De los límites administrativos de OpenStreetMap (Nominatim, 5/12/2026; © colaboradores de
 * OpenStreetMap, ODbL), redondeada hacia afuera al milésimo de grado. Es una CAJA, no el polígono:
 * las de departamentos vecinos se pisan, así que sirve para decir «esto está lejísimos de donde
 * buscás» (un aviso de Montevideo dibujado en Salto) y no para decidir a qué departamento
 * pertenece un punto.
 */
export const DEPARTMENT_BOXES: Readonly<Record<string, GeoBox>> = Object.freeze({
  Artigas: [-31.083, -57.891, -30.085, -55.989],
  Canelones: [-34.88, -56.494, -34.207, -55.393],
  'Cerro Largo': [-33.03, -55.356, -31.651, -53.182],
  Colonia: [-34.477, -58.433, -33.764, -56.982],
  Durazno: [-33.508, -57.201, -32.408, -55.005],
  Flores: [-33.986, -57.362, -33.119, -56.396],
  Florida: [-34.427, -56.537, -33.101, -55.098],
  Lavalleja: [-34.636, -55.625, -33.318, -54.128],
  Maldonado: [-35.032, -55.485, -33.928, -54.463],
  Montevideo: [-34.939, -56.432, -34.701, -56.017],
  Paysandú: [-32.596, -58.207, -31.452, -56.238],
  'Río Negro': [-33.441, -58.442, -32.342, -56.546],
  Rivera: [-32.111, -56.186, -30.832, -54.451],
  Rocha: [-34.802, -54.58, -33.15, -53.369],
  Salto: [-31.872, -58.084, -30.741, -56.009],
  'San José': [-34.785, -57.153, -33.832, -56.341],
  Soriano: [-33.956, -58.495, -33, -57.089],
  Tacuarembó: [-32.867, -56.684, -31.23, -54.667],
  'Treinta y Tres': [-33.461, -55.159, -32.697, -53.292],
})

/** El país: la unión de las diecinueve (tierra firme, sin las aguas del Río de la Plata). */
export const URUGUAY_BOX: GeoBox = Object.freeze(
  Object.values(DEPARTMENT_BOXES).reduce<[number, number, number, number]>(
    (all, box) => [
      Math.min(all[0], box[0]),
      Math.min(all[1], box[1]),
      Math.max(all[2], box[2]),
      Math.max(all[3], box[3]),
    ],
    [Infinity, Infinity, -Infinity, -Infinity]
  )
) as GeoBox

/**
 * Aire alrededor de la caja, en grados (unos 2 km): una coordenada sobre la rambla o sobre el
 * límite del departamento sigue contando.
 */
export const URUGUAY_FIT_MARGIN = 0.02

/**
 * Dónde mira una búsqueda, para encuadrar el mapa: el departamento elegido o, sin uno (o con un
 * nombre que no es de los diecinueve), el país. Ya trae el aire de `URUGUAY_FIT_MARGIN`.
 */
export function uruguayFitBox(department?: string | null): GeoBox {
  const known = !!department && Object.hasOwn(DEPARTMENT_BOXES, department)
  return expandGeoBox(known ? DEPARTMENT_BOXES[department]! : URUGUAY_BOX, URUGUAY_FIT_MARGIN)
}
