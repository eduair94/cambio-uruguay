// `/laptops-usadas-uruguay`, `/laptops-usadas-uruguay/<búsqueda>` and
// `/computadoras-usadas-uruguay/<búsqueda>`: the used-computer directory with the filter set.
// PURE module.
import type { SearchLanding } from './core'

export const LAPTOPS_PATH = '/laptops-usadas-uruguay'
const COMPUTERS = '/computadoras-usadas-uruguay'
const PITCH =
  ' de Facebook y Mercado Libre: procesador, RAM, disco y precio de cada una, comparado con lo que piden por máquinas iguales.'

/** The page of every used laptop: the notebook filter of the directory, at its own address. */
export const LAPTOPS_LANDING: SearchLanding = Object.freeze({
  path: LAPTOPS_PATH,
  filters: { tipo: 'notebook' },
  name: 'Laptops usadas',
  title: 'Laptops y notebooks usadas en Uruguay',
  lead: 'Laptops usadas de Facebook Marketplace y Mercado Libre en un solo buscador, con el procesador, la RAM y el disco que dice cada aviso y si pide más o menos que las laptops iguales.',
  pitch: PITCH,
  noun: 'laptops usadas en Uruguay',
})

/** A name inside a sentence: «889 MacBook usadas», «420 laptops HP usadas». */
const inSentence = (name: string) =>
  name.replace(/^(?:Laptops|Placas)\b/, word => word.toLowerCase())

const laptop = (
  slug: string,
  name: string,
  filters: Record<string, string>,
  lead: string
): SearchLanding => ({
  path: `${LAPTOPS_PATH}/${slug}`,
  filters: { tipo: 'notebook', ...filters },
  name,
  title: `${name} en Uruguay`,
  lead,
  pitch: PITCH,
  noun: inSentence(name),
})

export const LAPTOP_LANDINGS: readonly SearchLanding[] = Object.freeze([
  laptop(
    'macbook',
    'MacBook usadas',
    { marcaEquipo: 'Apple' },
    'MacBook Air y MacBook Pro usadas publicadas en Uruguay. Mirá primero el chip: las M1 en adelante siguen recibiendo macOS, las Intel ya casi no. Pedí ver que el equipo esté fuera de iCloud antes de pagar.'
  ),
  laptop(
    'hp',
    'Laptops HP usadas',
    { marcaEquipo: 'HP' },
    'Laptops HP usadas: las líneas de hogar (Pavilion, 14 y 15) y las de empresa (ProBook, EliteBook), que suelen salir de recambio de oficinas.'
  ),
  laptop(
    'lenovo',
    'Laptops Lenovo usadas',
    { marcaEquipo: 'Lenovo' },
    'Laptops Lenovo usadas: IdeaPad, ThinkPad, Legion y las demás líneas, con el procesador y la RAM que declara cada aviso.'
  ),
  laptop(
    'lenovo-thinkpad',
    'Lenovo ThinkPad usadas',
    { marcaEquipo: 'Lenovo', linea: 'thinkpad' },
    'Lenovo ThinkPad usadas, la línea de empresa: en muchos modelos la RAM y el disco se pueden cambiar. Preguntá por la batería, que es lo primero que se gasta.'
  ),
  laptop(
    'dell',
    'Laptops Dell usadas',
    { marcaEquipo: 'Dell' },
    'Laptops Dell usadas: Inspiron, Latitude, XPS y las demás líneas, con el procesador y la RAM que declara cada aviso.'
  ),
  laptop(
    'asus',
    'Laptops Asus usadas',
    { marcaEquipo: 'Asus' },
    'Laptops Asus usadas: VivoBook, ZenBook y las gamer TUF y ROG, con el procesador y la placa de video que declara cada aviso.'
  ),
  laptop(
    'gamer',
    'Laptops gamer usadas',
    { dedicada: '1' },
    'Laptops usadas con placa de video dedicada. Fijate en el modelo de la placa además del procesador, y pedí probarla con un juego: el calor es su punto débil.'
  ),
  {
    ...laptop(
      'baratas',
      'Laptops usadas baratas',
      { precioMaxUsd: '200' },
      'Laptops usadas de hasta US$ 200. A este precio casi todas son de más de seis años: buscá una con disco SSD y 8 GB de RAM, que es lo que más se nota al usarla.'
    ),
    pitch:
      ' de hasta US$ 200, de Facebook y Mercado Libre: procesador, RAM, disco y precio de cada una. Con las fallas que declara el aviso.',
  },
])

const computer = (
  slug: string,
  name: string,
  filters: Record<string, string>,
  lead: string,
  pitch: string
): SearchLanding => ({
  path: `${COMPUTERS}/${slug}`,
  filters,
  name,
  title: `${name} en Uruguay`,
  lead,
  pitch,
  noun: inSentence(name),
})

export const COMPUTER_LANDINGS: readonly SearchLanding[] = Object.freeze([
  computer(
    'pc-gamer',
    'PC gamer usadas',
    { tipo: 'desktop', dedicada: '1' },
    'PC de escritorio usadas con placa de video dedicada, con lo que saldría armar cada una hoy con piezas nuevas y con piezas usadas.',
    ' de Facebook y Mercado Libre, con su placa de video y procesador, y cuánto saldría armar cada una hoy con las mismas piezas.'
  ),
  computer(
    'pc-de-escritorio',
    'PC de escritorio usadas',
    { tipo: 'desktop' },
    'PC de escritorio usadas, de oficina y gamer, con lo que saldría armar cada una hoy con piezas nuevas y con piezas usadas.',
    ' de Facebook y Mercado Libre, con procesador, RAM y disco, y cuánto saldría armar cada una hoy con las mismas piezas.'
  ),
  computer(
    'placas-de-video',
    'Placas de video usadas',
    { tipo: 'gpu' },
    'Placas de video usadas publicadas sueltas, comparadas con lo que sale la misma placa nueva y con lo que piden otros por la misma usada. Pedí verla funcionando con un juego o una prueba de estrés.',
    ' de Facebook y Mercado Libre, con el precio de la misma placa nueva al lado para ver si conviene.'
  ),
])
