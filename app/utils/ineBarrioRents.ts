// app/utils/ineBarrioRents.ts
// El alquiler que se FIRMA por barrio de Montevideo (INE, Indicadores de Actividad Inmobiliaria):
// promedio de los contratos que empezaron en los últimos doce meses. Es la otra mitad de
// /alquiler/montevideo/<barrio>, que hasta acá sólo mostraba lo que se PIDE en los avisos.
//
// La foto la escribe `npm run ine_rent_barrios` (raíz). Este módulo arrastra las 62 filas: lo
// importa el servidor (`server/utils/rentalBarrio.ts`) y la página recibe sólo la suya; los textos
// viven en `rentalBarrioCopy.ts`.
import data from './ineBarrioRentsData.json'
import { rentalPlaceKey } from './rentalBarrioName'

export interface IneBarrioRent {
  /** El nombre de la zona del INE, sin abreviaturas: puede juntar dos barrios. */
  zone: string
  /** La zona del INE abarca más que el barrio de la página. */
  grouped: boolean
  /** Promedio en pesos corrientes de los contratos iniciados en los doce meses hasta `period`. */
  average: number
  contracts: number
  /** La misma medida un año antes. */
  previousAverage: number
  /** Último mes de los doce, "AAAA-MM". */
  period: string
  montevideoAverage: number
}

/**
 * Las zonas que el INE nombra juntas o abreviadas, y los barrios del sitio que caen en cada una.
 * Precisión sobre recall: Colón queda afuera porque el INE lo parte en dos zonas con promedios
 * distintos, y "Pocitos Nuevo" o "Puerto Buceo" porque el INE no los nombra.
 */
const COMPOSITE: Readonly<Record<string, { zone: string; barrios: readonly string[] }>> = {
  'Capurro, Bella Vista': {
    zone: 'Capurro y Bella Vista',
    barrios: ['capurro', 'bella vista', 'capurro bella vista', 'capurro, bella vista'],
  },
  'Casabó, Pajas Blancas': {
    zone: 'Casabó y Pajas Blancas',
    barrios: ['casabo', 'pajas blancas'],
  },
  'Castro, Castellanos': {
    zone: 'Castro y Pérez Castellanos',
    barrios: ['perez castellanos', 'castro perez castellanos'],
  },
  'Colón centro y noroeste': { zone: 'Colón centro y noroeste', barrios: [] },
  'Colón sureste, Abayubá': { zone: 'Colón sureste y Abayubá', barrios: ['abayuba'] },
  Figurita: { zone: 'La Figurita', barrios: ['la figurita', 'figurita'] },
  'La Paloma, Tomkinson': { zone: 'La Paloma y Tomkinson', barrios: ['tomkinson'] },
  'Lezica, Melilla': { zone: 'Lezica y Melilla', barrios: ['lezica', 'melilla'] },
  'Manga, Toledo Chico': { zone: 'Manga y Toledo Chico', barrios: ['toledo chico'] },
  'Maroñas, P.Guaraní': {
    zone: 'Maroñas y Parque Guaraní',
    barrios: ['maronas', 'parque guarani'],
  },
  'Merc.Modelo, Bolívar': {
    zone: 'Mercado Modelo y Bolívar',
    barrios: ['mercado modelo', 'bolivar'],
  },
  'Peñarol, Lavalleja': { zone: 'Peñarol y Lavalleja', barrios: ['penarol'] },
  'Pque.Batlle, V.Dolores': {
    zone: 'Parque Batlle y Villa Dolores',
    barrios: ['parque batlle', 'villa dolores'],
  },
  'Prado, Nueva Savona': { zone: 'Prado y Nueva Savona', barrios: ['prado', 'nueva savona'] },
  'Punta Rieles, Bell.Italia': {
    zone: 'Punta Rieles y Bella Italia',
    barrios: ['punta rieles', 'bella italia', 'punta de rieles'],
  },
  'Tres Ombues, P.Victoria': {
    zone: 'Tres Ombúes y Pueblo Victoria',
    barrios: ['tres ombues', 'pueblo victoria'],
  },
  'Villa Muñoz, Retiro': { zone: 'Villa Muñoz y Retiro', barrios: ['villa munoz', 'retiro'] },
}

const BY_BARRIO: ReadonlyMap<string, IneBarrioRent> = new Map(
  data.barrios.flatMap(({ name, average, contracts, previousAverage }) => {
    const composite = COMPOSITE[name]
    const zone = composite?.zone ?? name
    const rent: IneBarrioRent = {
      zone,
      grouped: zone.includes(' y '),
      average,
      contracts,
      previousAverage,
      period: data.period,
      montevideoAverage: data.montevideo.average,
    }
    return (composite?.barrios ?? [rentalPlaceKey(name)]).map(key => [key, rent] as const)
  })
)

/** Null fuera de Montevideo y en un barrio que el INE no publica con ese nombre. */
export function ineBarrioRent(department: string, neighborhood: string): IneBarrioRent | null {
  if (rentalPlaceKey(department) !== 'montevideo') return null
  return BY_BARRIO.get(rentalPlaceKey(neighborhood)) ?? null
}

/** Los nombres de zona que `COMPOSITE` espera: el test avisa si el INE renombra una fila. */
export const INE_COMPOSITE_ZONES: readonly string[] = Object.keys(COMPOSITE)
